const request = require('supertest');
const app = require('../server');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const TenantMembership = require('../models/TenantMembership');
const Department = require('../models/Department');
const Notification = require('../models/Notification');
const Show = require('../domains/shows/models/Show');
const { DEV_DEFAULT_PASSWORD } = require('../../shared/defaultPassword');
const { mintSessionAgent } = require('./helpers/mintTestSession');
const { PRESET_PAGES } = require('../utils/pagePermissions');

async function dept(slug, preset) {
  let d = await Department.findOne({ slug });
  if (!d) d = await Department.create({ name: slug, slug, permissionPreset: preset, pagePermissions: PRESET_PAGES[preset] });
  return d;
}

async function seedUser({ stamp, tenantId, suffix, preset = 'artist-management' }) {
  const d = await dept(`shows-${preset}`, preset);
  const user = await User.create({
    name: `Shows ${suffix}`,
    email: `shows-${stamp}-${suffix}@coreknot-test.local`,
    password: DEV_DEFAULT_PASSWORD,
    departmentId: d._id,
    tenantId,
  });
  await TenantMembership.findOneAndUpdate(
    { tenantId, userId: user._id },
    { $set: { role: 'member', status: 'active', joinedAt: new Date() } },
    { upsert: true },
  );
  const ctx = { user, tenantId, agent: null };
  await refreshAgent(ctx);
  return ctx;
}

/** Sessions are short-lived/rotating in this app — mint a fresh one per test (same as tenantIsolation). */
async function refreshAgent(ctx) {
  ctx.agent = request.agent(app);
  await mintSessionAgent(ctx.agent, ctx.user._id, { activeTenantId: String(ctx.tenantId) });
}

describe('Shows module', () => {
  const stamp = Date.now();
  let tenantA;
  let tenantB;
  let a;
  let a2;
  let b;
  let standard;

  // tests/setup.js wipes every collection after each test, so seed per test.
  beforeEach(async () => {
    tenantA = await Tenant.create({ name: `Shows A ${stamp}`, slug: `shows-a-${stamp}`, contactEmail: `sa-${stamp}@coreknot-test.local`, plan: 'pro' });
    tenantB = await Tenant.create({ name: `Shows B ${stamp}`, slug: `shows-b-${stamp}`, contactEmail: `sb-${stamp}@coreknot-test.local`, plan: 'pro' });
    a = await seedUser({ stamp, tenantId: tenantA._id, suffix: 'a' });
    a2 = await seedUser({ stamp, tenantId: tenantA._id, suffix: 'a2' });
    b = await seedUser({ stamp, tenantId: tenantB._id, suffix: 'b' });
    standard = await seedUser({ stamp, tenantId: tenantA._id, suffix: 'std', preset: 'standard' });
  });

  const createShow = (agent, body = {}) => agent.post('/api/shows').send({
    title: 'Sadhu Tiwari Live — Pune',
    brand: 'sadhu_tiwari_live',
    city: 'Pune',
    showDate: '2027-01-26',
    commercials: { fee: 200000 },
    ...body,
  });

  it('requires login', async () => {
    const res = await request(app).get('/api/shows');
    expect([401, 403]).toContain(res.statusCode);
  });

  it('requires the shows/artists page permission', async () => {
    const res = await standard.agent.get('/api/shows');
    expect(res.statusCode).toBe(403);
  });

  it('creates a show with the 9-step checklist', async () => {
    const res = await createShow(a.agent);
    expect(res.statusCode).toBe(201);
    expect(res.body.steps).toHaveLength(9);
    expect(res.body.steps.map((s) => s.key)).toEqual([
      'commercials', 'music_artist', 'term_sheet', 'promotion', 'logistics',
      'creatives', 'travel', 'itinerary', 'post_show',
    ]);
    expect(String(res.body.tenantId)).toBe(String(tenantA._id));
    expect(res.body.manager._id).toBe(String(a.user._id));
  });

  it.each([
    [{ title: { $gt: '' } }, 'object title (NoSQL injection)'],
    [{ title: '' }, 'empty title'],
    [{ title: 'x'.repeat(201) }, 'over-long title'],
    [{ brand: 'nope' }, 'unknown brand'],
    [{ commercials: { fee: -5 } }, 'negative fee'],
    [{ commercials: { fee: 'abc' } }, 'non-number fee'],
    [{ showDate: 'not-a-date' }, 'bad date'],
    [{ artistId: { $ne: null } }, 'object id injection'],
    [{ promoter: { email: 'not-an-email' } }, 'bad promoter email'],
    [{ commercials: { termSheetSigned: 'yes' } }, 'non-boolean flag'],
  ])('rejects %p (%s)', async (body) => {
    const res = await createShow(a.agent, body);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBeTruthy();
  });

  it('ignores fields that are not on the whitelist (tenantId, createdBy, tokenHash)', async () => {
    const res = await createShow(a.agent, {
      tenantId: String(tenantB._id),
      createdBy: String(b.user._id),
      logistics: { tokenHash: 'x', linkEnabled: true },
      videoByte: { unlocked: true },
    });
    // rejectClientTenantSpoof may 403 the tenantId outright; either way nothing leaks into B.
    if (res.statusCode === 201) {
      expect(String(res.body.tenantId)).toBe(String(tenantA._id));
      expect(res.body.videoByte.unlocked).toBe(false);
      expect(res.body.logistics.linkEnabled).toBe(false);
    } else {
      expect(res.statusCode).toBe(403);
    }
    expect(await Show.countDocuments({ tenantId: tenantB._id }).setOptions({ bypassTenant: true })).toBe(0);
  });

  it('keeps organisations apart (read, edit, delete, list)', async () => {
    const created = await createShow(a.agent);
    const id = created.body._id;
    expect((await b.agent.get(`/api/shows/${id}`)).statusCode).toBe(404);
    expect((await b.agent.patch(`/api/shows/${id}`).send({ title: 'hijack' })).statusCode).toBe(404);
    expect((await b.agent.patch(`/api/shows/${id}/steps/commercials`).send({ status: 'done' })).statusCode).toBe(404);
    expect((await b.agent.post(`/api/shows/${id}/logistics-link`)).statusCode).toBe(404);
    expect((await b.agent.delete(`/api/shows/${id}`)).statusCode).toBe(404);
    const list = await b.agent.get('/api/shows');
    expect(list.statusCode).toBe(200);
    expect(list.body.find((s) => s._id === id)).toBeUndefined();
    expect((await a.agent.get(`/api/shows/${id}`)).statusCode).toBe(200);
  });

  it('returns 404 (not 500) for malformed ids and unknown steps', async () => {
    expect((await a.agent.get('/api/shows/not-an-id')).statusCode).toBe(404);
    const created = await createShow(a.agent);
    expect((await a.agent.patch(`/api/shows/${created.body._id}/steps/nope`).send({ status: 'done' })).statusCode).toBe(404);
  });

  it('only lets members of the same organisation be assigned', async () => {
    const created = await createShow(a.agent);
    const id = created.body._id;
    const ok = await a.agent.patch(`/api/shows/${id}/steps/promotion`).send({ assignee: String(a2.user._id), status: 'in_progress' });
    expect(ok.statusCode).toBe(200);
    expect(ok.body.steps.find((s) => s.key === 'promotion').assignee._id).toBe(String(a2.user._id));
    const bad = await a.agent.patch(`/api/shows/${id}/steps/promotion`).send({ assignee: String(b.user._id) });
    expect(bad.statusCode).toBe(400);
    const badManager = await a.agent.patch(`/api/shows/${id}`).send({ manager: String(b.user._id) });
    expect(badManager.statusCode).toBe(400);
  });

  it('locks the video byte until 50% payment, and rejects over-payment', async () => {
    const created = await createShow(a.agent);
    const id = created.body._id;
    const early = await a.agent.patch(`/api/shows/${id}`).send({ videoByte: { recorded: true } });
    expect(early.statusCode).toBe(409);
    const over = await a.agent.patch(`/api/shows/${id}`).send({ commercials: { amountReceived: 300000 } });
    expect(over.statusCode).toBe(400);
    const half = await a.agent.patch(`/api/shows/${id}`).send({ commercials: { amountReceived: 100000 } });
    expect(half.statusCode).toBe(200);
    expect(half.body.paymentPercent).toBe(50);
    expect(half.body.videoByte.unlocked).toBe(true);
    const rec = await a.agent.patch(`/api/shows/${id}`).send({ videoByte: { recorded: true } });
    expect(rec.statusCode).toBe(200);
    expect(rec.body.videoByte.recorded).toBe(true);
  });

  it('will not complete the term sheet step until it is marked signed', async () => {
    const created = await createShow(a.agent);
    const id = created.body._id;
    expect((await a.agent.patch(`/api/shows/${id}/steps/term_sheet`).send({ status: 'done' })).statusCode).toBe(409);
    await a.agent.patch(`/api/shows/${id}`).send({ commercials: { termSheetSigned: true, lawyerLooped: true } });
    const done = await a.agent.patch(`/api/shows/${id}/steps/term_sheet`).send({ status: 'done' });
    expect(done.statusCode).toBe(200);
    const step = done.body.steps.find((s) => s.key === 'term_sheet');
    expect(step.status).toBe('done');
    expect(step.completedAt).toBeTruthy();
    expect(done.body.commercials.lawyerLooped).toBe(true);
  });

  describe('shared logistics link', () => {
    let showId;
    let token;

    beforeEach(async () => {
      const created = await createShow(a.agent, { commercials: { fee: 500000, notes: 'secret fee notes' }, promoter: { name: 'Neelam', phone: '+91 99999 00000' } });
      showId = created.body._id;
      const link = await a.agent.post(`/api/shows/${showId}/logistics-link`);
      expect(link.statusCode).toBe(201);
      token = link.body.token;
      expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
      expect(link.body.path).toBe(`/show-logistics/${token}`);
    });

    it('never returns the stored token hash', async () => {
      const detail = await a.agent.get(`/api/shows/${showId}`);
      expect(JSON.stringify(detail.body)).not.toContain('tokenHash');
      expect(JSON.stringify(detail.body)).not.toContain(token);
      const list = await a.agent.get('/api/shows');
      expect(JSON.stringify(list.body)).not.toContain('tokenHash');
    });

    it('public view works without login and hides money and contacts', async () => {
      const res = await request(app).get(`/api/public/shows/logistics/${token}`);
      expect(res.statusCode).toBe(200);
      expect(res.headers['cache-control']).toBe('no-store');
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('500000');
      expect(text).not.toContain('secret fee notes');
      expect(text).not.toContain('99999');
      expect(text).not.toContain('tenantId');
      expect(res.body.fieldKeys).toContain('hotel');
    });

    it('artist and promoter can both update, with a change log and a manager alert', async () => {
      const r1 = await request(app).post(`/api/public/shows/logistics/${token}`).send({ party: 'artist', name: 'Band lead', fields: { crewList: '6 people', hotel: 'Needs 3 rooms' } });
      expect(r1.statusCode).toBe(200);
      expect(r1.body.changed).toBe(2);
      const r2 = await request(app).post(`/api/public/shows/logistics/${token}`).send({ party: 'promoter', name: 'Neelam', fields: { hotel: 'Hotel Ritz, 3 rooms' } });
      expect(r2.body.changed).toBe(1);
      expect(r2.body.show.fields.hotel).toBe('Hotel Ritz, 3 rooms');
      const same = await request(app).post(`/api/public/shows/logistics/${token}`).send({ party: 'promoter', name: 'Neelam', fields: { hotel: 'Hotel Ritz, 3 rooms' } });
      expect(same.body.changed).toBe(0);
      const show = await Show.findById(showId).setOptions({ bypassTenant: true });
      expect(show.logistics.changes.map((c) => `${c.party}:${c.field}`).sort()).toEqual(['artist:crewList', 'artist:hotel', 'promoter:hotel']);
      const alerts = await Notification.find({ recipient: a.user._id, title: /logistics updated/ }).setOptions({ bypassTenant: true });
      expect(alerts.length).toBeGreaterThanOrEqual(2);
      expect(String(alerts[0].tenantId)).toBe(String(tenantA._id));
    });

    it('flags changes after the lock date as last-minute', async () => {
      await a.agent.patch(`/api/shows/${showId}`).send({ logisticsLockAt: '2020-01-01' });
      const res = await request(app).post(`/api/public/shows/logistics/${token}`).send({ party: 'artist', name: 'Band lead', fields: { techRequirements: '2 extra wedges' } });
      expect(res.body.late).toBe(true);
      const alert = await Notification.findOne({ recipient: a.user._id, title: /^Late change/ }).setOptions({ bypassTenant: true });
      expect(alert).toBeTruthy();
      expect(alert.type).toBe('alert');
    });

    it.each([
      [{ party: 'admin', name: 'x', fields: { hotel: 'a' } }, 'bad party'],
      [{ party: 'artist', name: '', fields: { hotel: 'a' } }, 'missing name'],
      [{ party: 'artist', name: 'x', fields: { hotel: { $set: 'x' } } }, 'object value'],
      [{ party: 'artist', name: 'x', fields: { hotel: 'a'.repeat(4001) } }, 'too long'],
      [{ party: 'artist', name: 'x', fields: { notAField: 'a' } }, 'unknown field only'],
      [{ party: 'artist', name: 'x', fields: 'hotel' }, 'fields not object'],
    ])('rejects bad public input %#', async (body) => {
      const res = await request(app).post(`/api/public/shows/logistics/${token}`).send(body);
      expect(res.statusCode).toBe(400);
    });

    it('rejects malformed and unknown tokens with 404', async () => {
      for (const t of ['short', 'x'.repeat(32), `${token.slice(0, -1)}A`, '../../etc/passwd', '%24ne']) {
        // eslint-disable-next-line no-await-in-loop
        const res = await request(app).get(`/api/public/shows/logistics/${encodeURIComponent(t)}`);
        expect(res.statusCode).toBe(404);
      }
    });

    it('rotating the link kills the old token; turning it off kills all', async () => {
      const rotated = await a.agent.post(`/api/shows/${showId}/logistics-link`);
      const fresh = rotated.body.token;
      expect(fresh).not.toBe(token);
      expect((await request(app).get(`/api/public/shows/logistics/${token}`)).statusCode).toBe(404);
      expect((await request(app).get(`/api/public/shows/logistics/${fresh}`)).statusCode).toBe(200);
      expect((await a.agent.delete(`/api/shows/${showId}/logistics-link`)).statusCode).toBe(200);
      expect((await request(app).get(`/api/public/shows/logistics/${fresh}`)).statusCode).toBe(404);
    });
  });

  it('versions the tech rider and flags edits after the lock date', async () => {
    const created = await createShow(a.agent);
    const id = created.body._id;
    const v1 = await a.agent.post(`/api/shows/${id}/tech-rider`).send({ content: '4 mics', note: 'first' });
    expect(v1.statusCode).toBe(201);
    expect(v1.body.version).toBe(1);
    await a.agent.patch(`/api/shows/${id}`).send({ techRiderLockAt: '2020-01-01' });
    const v2 = await a.agent.post(`/api/shows/${id}/tech-rider`).send({ content: '6 mics', note: 'musicians asked for more' });
    expect(v2.body.version).toBe(2);
    expect(v2.body.late).toBe(true);
    expect((await a.agent.post(`/api/shows/${id}/tech-rider`).send({ content: '' })).statusCode).toBe(400);
  });

  it('saves an itinerary with approximate times and enforces limits', async () => {
    const created = await createShow(a.agent);
    const id = created.body._id;
    const ok = await a.agent.put(`/api/shows/${id}/itinerary`).send({ items: [
      { date: '2027-01-26', approxTime: '~10:30', title: 'Flight to Pune', owner: 'Crew lead' },
      { approxTime: '17:00', title: 'Soundcheck', location: 'Venue', deliverable: 'Line check done' },
    ] });
    expect(ok.statusCode).toBe(200);
    expect(ok.body.itinerary).toHaveLength(2);
    expect((await a.agent.put(`/api/shows/${id}/itinerary`).send({ items: [{ title: '' }] })).statusCode).toBe(400);
    expect((await a.agent.put(`/api/shows/${id}/itinerary`).send({ items: Array.from({ length: 151 }, () => ({ title: 't' })) })).statusCode).toBe(400);
    expect((await a.agent.put(`/api/shows/${id}/itinerary`).send({ items: 'nope' })).statusCode).toBe(400);
  });

  it('brand guides are per organisation and reject unsafe links', async () => {
    const bad = await a.agent.put('/api/shows/brand-guides/aanand').send({ logoUrl: 'javascript:alert(1)' });
    expect(bad.statusCode).toBe(400);
    const badList = await a.agent.put('/api/shows/brand-guides/aanand').send({ assetLinks: [{ label: 'x', url: 'data:text/html,hi' }] });
    expect(badList.statusCode).toBe(400);
    const ok = await a.agent.put('/api/shows/brand-guides/aanand').send({
      approverName: 'Harshika',
      guidelines: 'Logo top-right, artist photo centred',
      assetLinks: [{ label: 'Hi-res pics', url: 'https://drive.google.com/x' }],
    });
    expect(ok.statusCode).toBe(200);
    expect((await a.agent.put('/api/shows/brand-guides/unknown').send({})).statusCode).toBe(404);
    const mine = await a.agent.get('/api/shows/brand-guides');
    expect(mine.body.find((g) => g.brand === 'aanand').approverName).toBe('Harshika');
    const theirs = await b.agent.get('/api/shows/brand-guides');
    expect(theirs.body.find((g) => g.brand === 'aanand').approverName).toBeUndefined();
  });

  it('deletes a show', async () => {
    const created = await createShow(a.agent);
    expect((await a.agent.delete(`/api/shows/${created.body._id}`)).statusCode).toBe(200);
    expect((await a.agent.get(`/api/shows/${created.body._id}`)).statusCode).toBe(404);
  });
});
