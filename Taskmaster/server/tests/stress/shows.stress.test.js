/**
 * Stress test — Shows API under concurrency. Run: npm run test:stress --workspace=coreknot-server
 * Not part of the default suite (slow); CI runs it via `npm run check` locally / on demand.
 */
const request = require('supertest');
const app = require('../../server');
const User = require('../../models/User');
const Tenant = require('../../models/Tenant');
const TenantMembership = require('../../models/TenantMembership');
const Department = require('../../models/Department');
const Show = require('../../domains/shows/models/Show');
const { DEV_DEFAULT_PASSWORD } = require('../../../shared/defaultPassword');
const { mintSessionAgent } = require('../helpers/mintTestSession');
const { PRESET_PAGES } = require('../../utils/pagePermissions');

jest.setTimeout(240000);

const pct = (arr, p) => {
  const s = [...arr].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

async function timed(fn) {
  const t = Date.now();
  const res = await fn();
  return { res, ms: Date.now() - t };
}

describe('Shows stress', () => {
  let agent;
  let token;
  let showId;

  beforeEach(async () => {
    const stamp = Date.now();
    const tenant = await Tenant.create({ name: `Stress ${stamp}`, slug: `stress-${stamp}`, contactEmail: `st-${stamp}@coreknot-test.local`, plan: 'pro' });
    const dept = await Department.create({ name: 'AM', slug: `am-${stamp}`, permissionPreset: 'artist-management', pagePermissions: PRESET_PAGES['artist-management'] });
    const user = await User.create({ name: 'Stress', email: `st-${stamp}@coreknot-test.local`, password: DEV_DEFAULT_PASSWORD, departmentId: dept._id, tenantId: tenant._id });
    await TenantMembership.create({ tenantId: tenant._id, userId: user._id, role: 'member', status: 'active', joinedAt: new Date() });
    agent = request.agent(app);
    await mintSessionAgent(agent, user._id, { activeTenantId: String(tenant._id) });
    const created = await agent.post('/api/shows').send({ title: 'Stress show', commercials: { fee: 100000 } });
    showId = created.body._id;
    token = (await agent.post(`/api/shows/${showId}/logistics-link`)).body.token;
  });

  it('200 parallel public updates from both parties: no errors, no lost change-log entries', async () => {
    const N = 200;
    const runs = await Promise.all(Array.from({ length: N }, (_, i) => timed(() => request(app)
      .post(`/api/public/shows/logistics/${token}`)
      .send({
        party: i % 2 ? 'promoter' : 'artist',
        name: `Person ${i}`,
        fields: { other: `update ${i}`, [i % 2 ? 'hotel' : 'crewList']: `value ${i}` },
      }))));
    const statuses = runs.map((r) => r.res.statusCode);
    const errors = statuses.filter((s) => s >= 500);
    const lat = runs.map((r) => r.ms);
    console.log(`public writes: n=${N} 2xx=${statuses.filter((s) => s < 300).length} 429=${statuses.filter((s) => s === 429).length} 5xx=${errors.length} p50=${pct(lat, 50)}ms p95=${pct(lat, 95)}ms max=${Math.max(...lat)}ms`);
    expect(errors).toHaveLength(0);
    const show = await Show.findById(showId).setOptions({ bypassTenant: true });
    const changedTotal = runs.reduce((n, r) => n + (r.res.body?.changed || 0), 0);
    // Every change a caller was told was saved must be in the log (no lost updates).
    expect(show.logistics.changes.length).toBe(changedTotal);
    expect(changedTotal).toBeGreaterThan(0);
  });

  it('400 parallel public reads stay fast and error-free', async () => {
    const N = 400;
    const runs = await Promise.all(Array.from({ length: N }, () => timed(() => request(app).get(`/api/public/shows/logistics/${token}`))));
    const statuses = runs.map((r) => r.res.statusCode);
    const lat = runs.map((r) => r.ms);
    console.log(`public reads: n=${N} 200=${statuses.filter((s) => s === 200).length} 5xx=${statuses.filter((s) => s >= 500).length} p95=${pct(lat, 95)}ms`);
    expect(statuses.filter((s) => s >= 500)).toHaveLength(0);
  });

  it('100 parallel team edits on one show (steps, payments, itinerary, rider) — no 5xx, consistent end state', async () => {
    const ops = [];
    const steps = ['commercials', 'music_artist', 'promotion', 'logistics', 'creatives', 'travel', 'itinerary', 'post_show'];
    for (let i = 0; i < 100; i += 1) {
      const kind = i % 4;
      if (kind === 0) ops.push(() => agent.patch(`/api/shows/${showId}/steps/${steps[i % steps.length]}`).send({ status: 'done', notes: `n${i}` }));
      if (kind === 1) ops.push(() => agent.patch(`/api/shows/${showId}`).send({ commercials: { amountReceived: (i % 10) * 10000 } }));
      if (kind === 2) ops.push(() => agent.post(`/api/shows/${showId}/tech-rider`).send({ content: `rider ${i}` }));
      if (kind === 3) ops.push(() => agent.put(`/api/shows/${showId}/itinerary`).send({ items: [{ title: `item ${i}` }] }));
    }
    const runs = await Promise.all(ops.map((op) => timed(op)));
    const statuses = runs.map((r) => r.res.statusCode);
    const lat = runs.map((r) => r.ms);
    console.log(`team writes: n=${ops.length} 2xx=${statuses.filter((s) => s < 300).length} 409=${statuses.filter((s) => s === 409).length} 5xx=${statuses.filter((s) => s >= 500).length} p95=${pct(lat, 95)}ms`);
    expect(statuses.filter((s) => s >= 500)).toHaveLength(0);
    const show = await Show.findById(showId).setOptions({ bypassTenant: true });
    const riderOk = runs.filter((r, i) => i % 4 === 2 && r.res.statusCode === 201).length;
    expect(show.techRider.versions.length).toBe(riderOk);
    expect(new Set(show.techRider.versions.map((v) => v.version)).size).toBe(show.techRider.versions.length);
    expect(show.steps).toHaveLength(9);
  });

  it('50 shows created in parallel all land in the right organisation', async () => {
    const runs = await Promise.all(Array.from({ length: 50 }, (_, i) => agent.post('/api/shows').send({ title: `Bulk ${i}` })));
    expect(runs.filter((r) => r.statusCode !== 201)).toHaveLength(0);
    const list = await agent.get('/api/shows');
    expect(list.body.length).toBe(51);
  });
});
