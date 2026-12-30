const express = require('express');
const mongoose = require('mongoose');
const asyncHandler = require('../../middleware/asyncHandler');
const { protect, requireAnyPageAccess } = require('../../middleware/authMiddleware');
const Show = require('./models/Show');
const ShowBrandGuide = require('./models/ShowBrandGuide');
const { countActiveMembers } = require('./services/showAccessService');
const {
  SHOW_BRANDS, SHOW_BRAND_LABELS, SHOW_STATUSES, SHOW_STEPS, LOGISTICS_FIELDS,
  POST_SHOW_CHECKS, VIDEO_BYTE_PAYMENT_THRESHOLD,
} = require('./services/showConstants');
const svc = require('./services/showService');

const router = express.Router();
const showsPage = requireAnyPageAccess('shows', 'artists');

router.use(protect);
router.use(showsPage);

const tenantOf = (req) => req.tenantId || req.user?.activeTenantId || req.user?.tenantId || null;

const sendError = (res, err) => {
  if (err instanceof svc.ShowInputError) return res.status(err.status).json({ error: err.message });
  if (err?.name === 'ValidationError' || err?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid show data' });
  }
  throw err;
};

const handle = (fn) => asyncHandler(async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    sendError(res, err);
  }
});

const loadShow = async (req, res, { withToken = false } = {}) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(404).json({ error: 'Show not found' });
    return null;
  }
  const query = Show.findById(req.params.id);
  if (withToken) query.select('+logistics.tokenHash');
  const show = await query;
  if (!show) res.status(404).json({ error: 'Show not found' });
  return show;
};

/** Assignee / manager must be an active member of the same organisation. */
const assertMembers = async (req, ids) => {
  const tenantId = tenantOf(req);
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (!unique.length) return;
  if (!tenantId) throw new svc.ShowInputError('Pick an organisation first', 400);
  const count = await countActiveMembers(tenantId, unique);
  if (count !== unique.length) throw new svc.ShowInputError('That person is not a member of this organisation');
};

const MAX_SAVE_ATTEMPTS = 15;

/**
 * Load → change → save with optimistic-concurrency retry. Parallel edits to one show (two people
 * ticking steps at once) raise a Mongoose VersionError; we reload and re-apply instead of 500-ing.
 * Returns the saved show, or null if a 404 was already sent.
 */
const mutateShow = async (req, res, mutate, opts = {}) => {
  for (let attempt = 1; ; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    const show = await loadShow(req, res, opts);
    if (!show) return null;
    // eslint-disable-next-line no-await-in-loop
    const out = await mutate(show);
    try {
      // eslint-disable-next-line no-await-in-loop
      await show.save();
      return { show, out };
    } catch (err) {
      if (err?.name !== 'VersionError' || attempt >= MAX_SAVE_ATTEMPTS) throw err;
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 5 + Math.floor(Math.random() * 20 * attempt)));
    }
  }
};

const populateShow = (q) => q
  .populate('manager', 'name email avatar')
  .populate('steps.assignee', 'name email avatar')
  .populate('artistId', 'name');

router.get('/meta', (req, res) => {
  res.json({
    brands: SHOW_BRANDS.map((key) => ({ key, label: SHOW_BRAND_LABELS[key] })),
    statuses: SHOW_STATUSES,
    steps: SHOW_STEPS,
    logisticsFields: LOGISTICS_FIELDS,
    postShowChecks: POST_SHOW_CHECKS,
    videoBytePaymentThreshold: VIDEO_BYTE_PAYMENT_THRESHOLD,
  });
});

router.get('/', handle(async (req, res) => {
  const filter = {};
  if (typeof req.query.status === 'string' && SHOW_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  if (typeof req.query.brand === 'string' && SHOW_BRANDS.includes(req.query.brand)) filter.brand = req.query.brand;
  const shows = await Show.find(filter)
    .select('title brand status city venue showDate promoter.name commercials manager steps.key steps.status videoByte createdAt updatedAt')
    .populate('manager', 'name avatar')
    .sort({ showDate: -1, createdAt: -1 })
    .limit(500);
  res.json(shows.map((s) => s.toJSON()));
}));

router.post('/', handle(async (req, res) => {
  const input = svc.pickShowInput(req.body, { requireTitle: true });
  await assertMembers(req, [input.manager]);
  const show = new Show({ createdBy: req.user._id, manager: input.manager ?? req.user._id });
  svc.applyShowInput(show, input);
  await show.save();
  const populated = await populateShow(Show.findById(show._id));
  res.status(201).json(populated.toJSON());
}));

// --- Brand guides (one per show type) — declared before /:id so 'brand-guides' is not an id.
router.get('/brand-guides', handle(async (req, res) => {
  const guides = await ShowBrandGuide.find({}).lean();
  const byBrand = Object.fromEntries(guides.map((g) => [g.brand, g]));
  res.json(SHOW_BRANDS.map((brand) => ({
    brand,
    label: SHOW_BRAND_LABELS[brand],
    ...(byBrand[brand] || {}),
  })));
}));

router.put('/brand-guides/:brand', handle(async (req, res) => {
  const { brand } = req.params;
  if (!SHOW_BRANDS.includes(brand)) return res.status(404).json({ error: 'Unknown show type' });
  const input = svc.pickBrandGuideInput(req.body);
  let guide = await ShowBrandGuide.findOne({ brand });
  if (!guide) guide = new ShowBrandGuide({ brand });
  guide.set({ ...input, updatedBy: req.user._id });
  await guide.save();
  return res.json(guide.toJSON());
}));

router.get('/:id', handle(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Show not found' });
  const show = await populateShow(Show.findById(req.params.id));
  if (!show) return res.status(404).json({ error: 'Show not found' });
  return res.json(show.toJSON());
}));

router.patch('/:id', handle(async (req, res) => {
  const input = svc.pickShowInput(req.body);
  await assertMembers(req, [input.manager]);
  const done = await mutateShow(req, res, (show) => svc.applyShowInput(show, input));
  if (!done) return;
  const populated = await populateShow(Show.findById(done.show._id));
  res.json(populated.toJSON());
}));

router.delete('/:id', handle(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Show not found' });
  const deleted = await Show.findOneAndDelete({ _id: req.params.id });
  if (!deleted) return res.status(404).json({ error: 'Show not found' });
  return res.json({ ok: true });
}));

router.patch('/:id/steps/:stepKey', handle(async (req, res) => {
  const input = svc.pickStepInput(req.body);
  await assertMembers(req, [input.assignee]);
  const done = await mutateShow(req, res, (show) => svc.applyStepInput(show, req.params.stepKey, input));
  if (!done) return;
  const populated = await populateShow(Show.findById(done.show._id));
  res.json(populated.toJSON());
}));

router.post('/:id/tech-rider', handle(async (req, res) => {
  const input = svc.pickRiderInput(req.body);
  const show = await loadShow(req, res);
  if (!show) return;
  // Reserve the version number atomically, then append (capped) — safe under parallel saves.
  const counter = await Show.findOneAndUpdate(
    { _id: show._id },
    { $inc: { 'techRider.versionCounter': 1 } },
    { new: true, projection: { 'techRider.versionCounter': 1 } },
  );
  const version = svc.buildRiderVersion(show, input, counter.techRider.versionCounter, req.user._id);
  await Show.updateOne(
    { _id: show._id },
    { $push: { 'techRider.versions': { $each: [version], $slice: -svc.MAX_RIDER_VERSIONS } } },
  );
  res.status(201).json(version);
}));

router.put('/:id/itinerary', handle(async (req, res) => {
  const items = svc.pickItinerary(req.body);
  const show = await loadShow(req, res);
  if (!show) return;
  // Whole-list replace: one atomic write (last save wins), no version conflicts under load.
  const saved = await Show.findOneAndUpdate({ _id: show._id }, { $set: { itinerary: items } }, { new: true, runValidators: true });
  res.json({ itinerary: saved.toJSON().itinerary });
}));

/** Team-side logistics edit (logged as 'team'). */
router.patch('/:id/logistics', handle(async (req, res) => {
  const input = svc.pickLogisticsInput(req.body, { party: 'team', name: req.user.name || req.user.email });
  const show = await loadShow(req, res);
  if (!show) return;
  const { changes, update } = svc.buildLogisticsUpdate(show, input);
  const current = update
    ? await Show.findOneAndUpdate({ _id: show._id }, update, { new: true })
    : show;
  res.json({ logistics: current.toJSON().logistics, changed: changes.length });
}));

/** Create or rotate the shared link. The raw token is returned once and never stored. */
router.post('/:id/logistics-link', handle(async (req, res) => {
  const done = await mutateShow(req, res, (show) => svc.issueLogisticsToken(show), { withToken: true });
  if (!done) return;
  res.status(201).json({ token: done.out, path: `/show-logistics/${done.out}`, tokenHint: done.show.logistics.tokenHint });
}));

router.delete('/:id/logistics-link', handle(async (req, res) => {
  const done = await mutateShow(req, res, (show) => {
    show.set('logistics.tokenHash', null);
    show.set('logistics.linkEnabled', false);
  }, { withToken: true });
  if (!done) return;
  res.json({ ok: true });
}));

module.exports = router;
