const Tenant = require('../models/Tenant');

const emailDomain = (email) => {
  const normalized = String(email || '').trim().toLowerCase();
  const at = normalized.lastIndexOf('@');
  return at >= 0 ? normalized.slice(at + 1) : '';
};

const matchesAllowedDomain = (email, allowedDomain) => {
  const domain = String(allowedDomain || '').trim().toLowerCase();
  if (!domain) return true;
  return emailDomain(email) === domain;
};

const pinnedClerkOrganizationId = () =>
  String(process.env.CLERK_ORGANIZATION_ID || '').trim() || null;

/** Opt-in org gate — pinned CLERK_ORGANIZATION_ID alone does not block users-only login. */
const shouldEnforceClerkOrganization = () =>
  String(process.env.CLERK_REQUIRE_ORGANIZATION || '').trim().toLowerCase() === 'true';

const resolveClerkOrganizationId = ({ bodyOrganizationId, tokenOrganizationId } = {}) => {
  const fromToken = String(tokenOrganizationId || '').trim();
  if (fromToken) return fromToken;
  const fromBody = String(bodyOrganizationId || '').trim();
  if (fromBody) return fromBody;
  const pinned = pinnedClerkOrganizationId();
  return pinned || null;
};

const resolveTenantForOrganization = async (clerkOrganizationId) => {
  if (!clerkOrganizationId) return null;
  return Tenant.findOne({ clerkOrganizationId })
    .setOptions({ bypassTenant: true })
    .lean();
};

const tenantAllowedDomain = (tenant) => {
  const fromTenant = String(tenant?.allowedEmailDomain || '').trim().toLowerCase();
  if (fromTenant) return fromTenant;
  return String(process.env.ALLOWED_DOMAIN || '').trim().toLowerCase();
};

const isOrgMember = async (clerkClient, clerkUserId, clerkOrganizationId) => {
  if (!clerkUserId || !clerkOrganizationId) return false;
  try {
    const list = await clerkClient.users.getOrganizationMembershipList({
      userId: clerkUserId,
      limit: 100,
    });
    const memberships = list?.data || [];
    return memberships.some(
      (entry) => entry?.organization?.id === clerkOrganizationId
        || entry?.organizationId === clerkOrganizationId,
    );
  } catch {
    return false;
  }
};

const addOrgMember = async (clerkClient, clerkUserId, clerkOrganizationId, role = 'org:member') => {
  await clerkClient.organizations.createOrganizationMembership({
    organizationId: clerkOrganizationId,
    userId: clerkUserId,
    role,
  });
};

/**
 * Ensure Clerk user may access the deployment organization.
 * Members (incl. accepted invites) pass. Matching verified domain auto-joins org.
 */
const ensureClerkOrganizationAccess = async ({
  clerkClient,
  clerkUserId,
  email,
  clerkOrganizationId,
  tenant,
  adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
}) => {
  if (!clerkOrganizationId) {
    return { joined: false, reason: 'none' };
  }

  const emailLower = String(email || '').trim().toLowerCase();
  const allowedDomain = tenantAllowedDomain(tenant);

  if (await isOrgMember(clerkClient, clerkUserId, clerkOrganizationId)) {
    return { joined: false, reason: 'member' };
  }

  if (emailLower === adminEmail) {
    await addOrgMember(clerkClient, clerkUserId, clerkOrganizationId);
    return { joined: true, reason: 'admin_bootstrap' };
  }

  if (allowedDomain && matchesAllowedDomain(emailLower, allowedDomain)) {
    await addOrgMember(clerkClient, clerkUserId, clerkOrganizationId);
    return { joined: true, reason: 'verified_domain' };
  }

  const err = new Error(
    allowedDomain
      ? `Access restricted to @${allowedDomain} or invited members of this organization.`
      : 'You are not a member of this organization. Ask an admin for an invitation.',
  );
  err.status = 403;
  throw err;
};

/**
 * The organization id can come from the request body or the env pin, so it proves nothing by itself.
 * Return the tenant only when the person belongs to it; otherwise null (they sign in without an org).
 */
const resolveVerifiedTenant = async ({ clerkClient, profile, clerkOrganizationId, tenant }) => {
  if (!tenant) return null;
  if (profile.clerkOrganizationId === clerkOrganizationId) return tenant;

  const User = require('../models/User');
  const { getMembership } = require('../services/tenantMembershipService');
  const user = await User.findOne({ email: profile.email }).select('tenantId').setOptions({ bypassTenant: true });
  if (user && (String(user.tenantId || '') === String(tenant._id) || await getMembership(user._id, tenant._id))) {
    return tenant;
  }

  const email = String(profile.email || '').trim().toLowerCase();
  const isPinned = clerkOrganizationId === pinnedClerkOrganizationId();
  const allowedDomain = isPinned ? tenantAllowedDomain(tenant) : String(tenant.allowedEmailDomain || '').trim();
  if (allowedDomain && matchesAllowedDomain(email, allowedDomain)) return tenant;
  if (isPinned && email && email === (process.env.ADMIN_EMAIL || '').trim().toLowerCase()) return tenant;

  return await isOrgMember(clerkClient, profile.clerkUserId, clerkOrganizationId) ? tenant : null;
};

module.exports = {
  resolveVerifiedTenant,
  emailDomain,
  matchesAllowedDomain,
  pinnedClerkOrganizationId,
  shouldEnforceClerkOrganization,
  resolveClerkOrganizationId,
  resolveTenantForOrganization,
  tenantAllowedDomain,
  isOrgMember,
  ensureClerkOrganizationAccess,
};
