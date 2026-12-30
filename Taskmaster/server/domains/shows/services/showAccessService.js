/**
 * Cross-tenant lookups for Shows, kept in one allow-listed service (see bypassTenantPolicy):
 *  - resolve a show from its public logistics token (no tenant context on the public link)
 *  - check assignees are members of the caller's organisation
 */
const Show = require('../models/Show');
const TenantMembership = require('../../../models/TenantMembership');
const { bypassOptions } = require('../../../infrastructure/database/bypassTenantPolicy');
const { hashToken, isValidTokenShape } = require('./showService');

const PUBLIC_LINK = 'show logistics public link resolves tenant by token hash';

async function findShowByLogisticsToken(token) {
  if (!isValidTokenShape(token)) return null;
  return Show.findOne({
    'logistics.tokenHash': hashToken(token),
    'logistics.linkEnabled': true,
  })
    .select('+logistics.tokenHash')
    .setOptions(bypassOptions(PUBLIC_LINK));
}

async function countActiveMembers(tenantId, userIds) {
  return TenantMembership.countDocuments({
    tenantId,
    userId: { $in: userIds },
    status: 'active',
  }).setOptions(bypassOptions('show assignee must belong to caller tenant'));
}

/** Atomic logistics write from the public link (no tenant context; id came from the token lookup). */
async function applyPublicLogisticsUpdate(showId, update) {
  return Show.findOneAndUpdate({ _id: showId, 'logistics.linkEnabled': true }, update, { new: true })
    .setOptions(bypassOptions(PUBLIC_LINK));
}

module.exports = { findShowByLogisticsToken, countActiveMembers, applyPublicLogisticsUpdate };
