/**
 * Public logistics link for a live show — the artist team and the promoter both fill the same
 * page. Access is by an unguessable token (only its hash is stored). No login, so:
 *  - strict per-IP and per-token rate limits
 *  - only the fields they are allowed to see/edit are exposed (no fees, contacts or notes)
 */
const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = require('express-rate-limit');
const asyncHandler = require('../middleware/asyncHandler');
const { config } = require('../config');
const { findShowByLogisticsToken, applyPublicLogisticsUpdate } = require('../domains/shows/services/showAccessService');
const svc = require('../domains/shows/services/showService');
const { SHOW_BRAND_LABELS, LOGISTICS_FIELDS } = require('../domains/shows/services/showConstants');
const logger = require('../utils/logger');

const router = express.Router();

const keyFor = (prefix) => (req) => `${prefix}:${String(req.params.token || '').slice(0, 40)}:${ipKeyGenerator(req)}`;

const readLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: config.isProduction ? 60 : 600,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: keyFor('show-logistics-read'),
  message: { error: 'Too many requests. Try again in a minute.' },
});

const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: config.isProduction ? 20 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: keyFor('show-logistics-write'),
  message: { error: 'Too many updates. Try again in a minute.' },
});

const notFound = (res) => res.status(404).json({ error: 'This link is invalid or has been turned off.' });

function publicView(show) {
  const json = show.toJSON();
  const latestRider = (json.techRider?.versions || []).at(-1) || null;
  return {
    title: json.title,
    brand: SHOW_BRAND_LABELS[json.brand] || 'Show',
    city: json.city,
    venue: json.venue,
    showDate: json.showDate,
    lockAt: json.logistics?.lockAt || null,
    fields: Object.fromEntries(LOGISTICS_FIELDS.map((f) => [f, json.logistics?.fields?.[f] || ''])),
    fieldKeys: LOGISTICS_FIELDS,
    recentChanges: (json.logistics?.changes || []).slice(-30).reverse()
      .map(({ party, name, field, late, at }) => ({ party, name, field, late, at })),
    techRider: latestRider ? { version: latestRider.version, content: latestRider.content } : null,
    itinerary: json.itinerary || [],
  };
}

async function notifyManager(show, changes, who) {
  const recipient = show.manager || show.createdBy;
  if (!recipient || !changes.length) return;
  try {
    const Notification = require('../models/Notification');
    const late = changes.some((c) => c.late);
    await Notification.create({
      _id: `show-logistics-${crypto.randomUUID()}`,
      tenantId: show.tenantId,
      recipient,
      title: `${late ? 'Late change: ' : ''}${show.title} logistics updated`,
      message: `${who.name} (${who.party}) changed ${changes.map((c) => c.field).join(', ')}`.slice(0, 500),
      type: late ? 'alert' : 'reminder',
      category: 'system',
      actionUrl: `/shows?show=${show._id}`,
    });
  } catch (err) {
    logger.warn('PublicShow', 'manager notification failed', { error: err.message });
  }
}

router.get('/logistics/:token', readLimiter, asyncHandler(async (req, res) => {
  const show = await findShowByLogisticsToken(req.params.token);
  if (!show) return notFound(res);
  res.set('Cache-Control', 'no-store');
  return res.json(publicView(show));
}));

router.post('/logistics/:token', writeLimiter, asyncHandler(async (req, res) => {
  const show = await findShowByLogisticsToken(req.params.token);
  if (!show) return notFound(res);
  let input;
  try {
    input = svc.pickLogisticsInput(req.body);
  } catch (err) {
    if (err instanceof svc.ShowInputError) return res.status(err.status).json({ error: err.message });
    throw err;
  }
  const { changes, late, update } = svc.buildLogisticsUpdate(show, input);
  let current = show;
  if (update) {
    current = await applyPublicLogisticsUpdate(show._id, update);
    if (!current) return notFound(res);
    await notifyManager(current, changes, input);
  }
  res.set('Cache-Control', 'no-store');
  return res.json({ ok: true, changed: changes.length, late, show: publicView(current) });
}));

module.exports = router;
