/**
 * New-user login bug: admin-created users whose Clerk login is incomplete must be reported to the
 * admin, and deleting a user must remove their Clerk login (else Clerk sign-in recreates them).
 */
jest.mock('../utils/clerkAuth', () => {
  const actual = jest.requireActual('../utils/clerkAuth');
  return { ...actual, isClerkConfigured: jest.fn(() => false) };
});
jest.mock('../utils/clerkUserProvisioning', () => {
  const actual = jest.requireActual('../utils/clerkUserProvisioning');
  return {
    ...actual,
    provisionClerkUserForCoreKnotUser: jest.fn(),
    deleteClerkUser: jest.fn(),
  };
});

const request = require('supertest');
const app = require('../server');
const User = require('../models/User');
const Department = require('../models/Department');
const Tenant = require('../models/Tenant');
const TenantMembership = require('../models/TenantMembership');
const { isClerkConfigured } = require('../utils/clerkAuth');
const provisioning = require('../utils/clerkUserProvisioning');
const { DEV_DEFAULT_PASSWORD } = require('../../shared/defaultPassword');
const { mintSessionAgent } = require('./helpers/mintTestSession');
const { PRESET_PAGES } = require('../utils/pagePermissions');

async function adminAgent() {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const tenant = await Tenant.create({ name: `CW ${stamp}`, slug: `cw-${stamp}`, contactEmail: `cw-${stamp}@coreknot-test.local`, plan: 'pro' });
  const dept = await Department.create({ name: 'Admin', slug: 'admin', permissionPreset: 'admin', pagePermissions: PRESET_PAGES.admin });
  const admin = await User.create({ name: 'Admin', email: `admin-${stamp}@coreknot-test.local`, password: DEV_DEFAULT_PASSWORD, departmentId: dept._id, tenantId: tenant._id });
  await TenantMembership.create({ tenantId: tenant._id, userId: admin._id, role: 'owner', status: 'active', joinedAt: new Date() });
  const agent = request.agent(app);
  await mintSessionAgent(agent, admin._id, { activeTenantId: String(tenant._id) });
  return { agent, stamp, tenant };
}

describe('admin create/delete user — Clerk login integrity', () => {
  afterEach(() => {
    isClerkConfigured.mockReturnValue(false);
  });

  it('warns the admin when the Clerk org membership could not be added', async () => {
    const { agent, stamp } = await adminAgent();
    provisioning.provisionClerkUserForCoreKnotUser.mockResolvedValue({
      clerkUserId: `user_${stamp}`,
      created: true,
      orgMembership: { joined: false, reason: 'org membership quota reached' },
    });
    isClerkConfigured.mockReturnValue(true);
    const res = await agent.post('/api/users').send({ name: 'New Person', email: `new-${stamp}@coreknot-test.local` });
    expect(res.statusCode).toBe(201);
    expect(res.body.credentials.temporaryPassword).toMatch(/.{16}/);
    expect(res.body.warnings.join(' ')).toMatch(/Clerk organization failed/);
    const call = provisioning.provisionClerkUserForCoreKnotUser.mock.calls.at(-1)[0];
    // The same password the admin is shown is the one sent to Clerk.
    expect(call.plainPassword).toBe(res.body.credentials.temporaryPassword);
    const saved = await User.findOne({ email: `new-${stamp}@coreknot-test.local` }).select('+password').setOptions({ bypassTenant: true });
    expect(await saved.comparePassword(res.body.credentials.temporaryPassword)).toBe(true);
    expect(saved.clerkId).toBe(`user_${stamp}`);
  });

  it('no warnings when Clerk provisioning fully succeeds', async () => {
    const { agent, stamp } = await adminAgent();
    provisioning.provisionClerkUserForCoreKnotUser.mockResolvedValue({ clerkUserId: `user_ok_${stamp}`, created: true, orgMembership: { joined: true } });
    isClerkConfigured.mockReturnValue(true);
    const res = await agent.post('/api/users').send({ name: 'Ok Person', email: `ok-${stamp}@coreknot-test.local` });
    expect(res.statusCode).toBe(201);
    expect(res.body.warnings).toBeUndefined();
  });

  it('a new user is an active member at once, so they can be assigned to a show before first login', async () => {
    const { agent, stamp, tenant } = await adminAgent();
    const res = await agent.post('/api/users').send({ name: 'Fresh Person', email: `fresh-${stamp}@coreknot-test.local` });
    expect(res.statusCode).toBe(201);
    const saved = await User.findOne({ email: `fresh-${stamp}@coreknot-test.local` }).setOptions({ bypassTenant: true });
    const row = await TenantMembership.findOne({ userId: saved._id, tenantId: tenant._id }).setOptions({ bypassTenant: true });
    expect(row).toMatchObject({ status: 'active', role: 'member' });
    const show = await agent.post('/api/shows').send({ title: 'Assign test', brand: 'college', manager: String(saved._id) });
    expect(show.statusCode).toBe(201);
    expect(String(show.body.manager._id || show.body.manager)).toBe(String(saved._id));
  });

  it('deleting a user also deletes their Clerk login, and reports failures', async () => {
    const { agent, stamp, tenant } = await adminAgent();
    const victim = await User.create({ name: 'Leaver', email: `leaver-${stamp}@coreknot-test.local`, password: DEV_DEFAULT_PASSWORD, clerkId: `user_leaver_${stamp}`, tenantId: tenant._id });
    provisioning.deleteClerkUser.mockResolvedValue({ deleted: true });
    const ok = await agent.delete(`/api/users/${victim._id}`);
    expect(ok.statusCode).toBe(200);
    expect(provisioning.deleteClerkUser).toHaveBeenCalledWith(`user_leaver_${stamp}`);
    expect(ok.body.warning).toBeUndefined();

    const victim2 = await User.create({ name: 'Leaver2', email: `leaver2-${stamp}@coreknot-test.local`, password: DEV_DEFAULT_PASSWORD, clerkId: `user_l2_${stamp}`, tenantId: tenant._id });
    provisioning.deleteClerkUser.mockResolvedValue({ deleted: false, reason: 'Clerk API down' });
    const warn = await agent.delete(`/api/users/${victim2._id}`);
    expect(warn.statusCode).toBe(200);
    expect(warn.body.warning).toMatch(/Clerk API down/);
  });
});
