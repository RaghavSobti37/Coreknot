/** Website forms (Developers page) — org owners/admins can manage forms; ordinary members cannot. */
const request = require('supertest');
const app = require('../server');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const Department = require('../models/Department');
const TenantMembership = require('../models/TenantMembership');
const { DEV_DEFAULT_PASSWORD } = require('../../shared/defaultPassword');
const { mintSessionAgent } = require('./helpers/mintTestSession');
const { PRESET_PAGES } = require('../utils/pagePermissions');

async function seedUser(tenant, { dept, role }) {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const user = await User.create({ name: `U ${stamp}`, email: `u-${stamp}@coreknot-test.local`, password: DEV_DEFAULT_PASSWORD, departmentId: dept?._id, tenantId: tenant._id });
  await TenantMembership.create({ tenantId: tenant._id, userId: user._id, role, status: 'active', joinedAt: new Date() });
  const agent = request.agent(app);
  await mintSessionAgent(agent, user._id, { activeTenantId: String(tenant._id) });
  return agent;
}

describe('GET /api/forms access', () => {
  let tenant;
  beforeEach(async () => {
    const stamp = Date.now();
    tenant = await Tenant.create({ name: `F ${stamp}`, slug: `f-${stamp}`, contactEmail: `f-${stamp}@coreknot-test.local`, plan: 'pro' });
  });

  it('lets an org owner without a legacy role field in (was 403)', async () => {
    const agent = await seedUser(tenant, { role: 'owner' });
    const res = await agent.get('/api/forms');
    expect(res.statusCode).toBe(200);
  });

  it('lets an admin-department user in', async () => {
    const dept = await Department.create({ tenantId: tenant._id, name: 'Admin', slug: 'admin', permissionPreset: 'admin', pagePermissions: PRESET_PAGES.admin });
    const agent = await seedUser(tenant, { dept, role: 'member' });
    expect((await agent.get('/api/forms')).statusCode).toBe(200);
  });

  it('keeps ordinary members out', async () => {
    const dept = await Department.create({ tenantId: tenant._id, name: 'Sales', slug: 'sales', permissionPreset: 'standard', pagePermissions: PRESET_PAGES.standard });
    const agent = await seedUser(tenant, { dept, role: 'member' });
    expect((await agent.get('/api/forms')).statusCode).toBe(403);
  });
});
