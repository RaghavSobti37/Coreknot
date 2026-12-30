/** A stranger, a removed member and a normal member must not reach data that is not theirs. */
jest.mock('../utils/clerkAuth', () => ({
  ...jest.requireActual('../utils/clerkAuth'),
  isClerkConfigured: jest.fn(() => true),
  verifyClerkSessionToken: jest.fn(),
}));
jest.mock('@clerk/clerk-sdk-node', () => ({
  clerkClient: {
    users: { getOrganizationMembershipList: jest.fn(), getUser: jest.fn() },
    organizations: { createOrganizationMembership: jest.fn() },
  },
  verifyToken: jest.fn(),
}));

const request = require('supertest');
const { clerkClient } = require('@clerk/clerk-sdk-node');
const { verifyClerkSessionToken } = require('../utils/clerkAuth');
const app = require('../server');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const TenantMembership = require('../models/TenantMembership');
const { mintSessionAgent } = require('./helpers/mintTestSession');

const BYPASS = { bypassTenant: true };
const ORG = 'org_victim';
let tenant;

const signIn = ({ email, tokenOrg = null, body = {} }) => {
  verifyClerkSessionToken.mockResolvedValue({
    clerkUserId: `user_${email}`, email, name: 'Someone', clerkOrganizationId: tokenOrg,
  });
  return request(app).post('/api/auth/clerk-establish').send({ token: 'signed', ...body });
};
const membershipOf = async (email) => {
  const user = await User.findOne({ email }).setOptions(BYPASS);
  return TenantMembership.findOne({ userId: user._id, tenantId: tenant._id }).setOptions(BYPASS);
};
const agentFor = async (user) => {
  const agent = request.agent(app);
  await mintSessionAgent(agent, user._id, { activeTenantId: String(tenant._id) });
  return agent;
};

beforeEach(async () => {
  clerkClient.users.getOrganizationMembershipList.mockResolvedValue({ data: [] });
  tenant = await Tenant.create({
    name: 'Victim', slug: `victim-${Date.now()}`, contactEmail: 'v@victim.test', clerkOrganizationId: ORG, allowedEmailDomain: 'victim.test',
  });
});
afterEach(() => { delete process.env.CLERK_ORGANIZATION_ID; });

describe('clerk-establish organization access', () => {
  it('does not add a stranger who sends another org id', async () => {
    const res = await signIn({ email: 'stranger@evil.test', body: { organizationId: ORG } });
    expect(res.status).toBe(200);
    expect(res.body.activeTenantId).not.toBe(String(tenant._id));
    expect(await membershipOf('stranger@evil.test')).toBeNull();
  });

  it('does not add a stranger to the pinned org', async () => {
    process.env.CLERK_ORGANIZATION_ID = ORG;
    const res = await signIn({ email: 'newcomer@evil.test' });
    expect(res.status).toBe(200);
    expect(await membershipOf('newcomer@evil.test')).toBeNull();
  });

  it.each([
    ['the signed token names the org', { email: 'a@else.test', tokenOrg: ORG }, []],
    ['Clerk lists them as a member', { email: 'b@else.test', body: { organizationId: ORG } }, [{ organization: { id: ORG } }]],
    ['their verified email matches the org domain', { email: 'c@victim.test', body: { organizationId: ORG } }, []],
  ])('lets a member in when %s', async (_label, login, clerkRows) => {
    clerkClient.users.getOrganizationMembershipList.mockResolvedValue({ data: clerkRows });
    const res = await signIn(login);
    expect(res.status).toBe(200);
    expect(res.body.activeTenantId).toBe(String(tenant._id));
    expect((await membershipOf(login.email)).status).toBe('active');
  });

  it('lets an existing CoreKnot member in without a Clerk membership', async () => {
    const user = await User.create({ name: 'Old', email: 'old@else.test', tenantId: tenant._id });
    await TenantMembership.create({ userId: user._id, tenantId: tenant._id });
    const res = await signIn({ email: user.email, body: { organizationId: ORG } });
    expect(res.body.activeTenantId).toBe(String(tenant._id));
  });

  it('does not reopen access for a removed member', async () => {
    const user = await User.create({ name: 'Gone', email: 'gone@victim.test', tenantId: tenant._id });
    await TenantMembership.create({ userId: user._id, tenantId: tenant._id, status: 'suspended' });
    const res = await signIn({ email: user.email, tokenOrg: ORG });
    const cookie = res.headers['set-cookie'].map((c) => c.split(';')[0]).filter((c) => !c.endsWith('=')).join('; ');
    expect((await request(app).get('/api/users/directory').set('Cookie', cookie)).status).toBe(403);
  });
});

describe('member data', () => {
  it('blocks a removed member, and still lets them load their own profile', async () => {
    const user = await User.create({ name: 'Removed', email: 'removed@victim.test', tenantId: tenant._id });
    await TenantMembership.create({ userId: user._id, tenantId: tenant._id, status: 'suspended' });
    const agent = await agentFor(user);
    expect((await agent.get('/api/users/directory')).status).toBe(403);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  it.each(['/api/users/directory', '/api/users/team', '/api/auth/me', '/api/auth/session'])('%s never returns Google tokens or push keys', async (url) => {
    const user = await User.create({
      name: 'Member', email: 'member@victim.test', tenantId: tenant._id,
      googleAccessToken: 'LEAK', googleRefreshToken: 'LEAK',
      googleAccounts: [{ email: 'g@victim.test', accessToken: 'LEAK', refreshToken: 'LEAK' }],
      pushSubscriptions: [{ endpoint: 'https://push.test/LEAK', keys: { p256dh: 'LEAK', auth: 'LEAK' } }],
    });
    await TenantMembership.create({ userId: user._id, tenantId: tenant._id });
    const res = await (await agentFor(user)).get(url);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).toContain('member@victim.test');
    expect(JSON.stringify(res.body)).not.toContain('LEAK');
  });
});
