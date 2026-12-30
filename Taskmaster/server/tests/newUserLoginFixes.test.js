const mongoose = require('mongoose');
const {
  clientIp, isWithinMfaEnrollmentGrace, needsMfaEnrollment, MFA_ENROLLMENT_GRACE_MS,
} = require('../services/tenantSecurityService');

describe('new-user login fixes', () => {
  it('ignores a spoofed X-Forwarded-For and uses the Express-resolved ip', () => {
    const req = { ip: '::ffff:10.1.2.3', headers: { 'x-forwarded-for': '1.2.3.4, 10.1.2.3' } };
    expect(clientIp(req)).toBe('10.1.2.3');
    expect(clientIp({ ip: '203.0.113.9', headers: {} })).toBe('203.0.113.9');
  });

  it('gives brand-new accounts a 2FA enrolment window, but not old ones', () => {
    const fresh = { _id: new mongoose.Types.ObjectId() };
    expect(isWithinMfaEnrollmentGrace(fresh)).toBe(true);
    const oldSeconds = Math.floor((Date.now() - MFA_ENROLLMENT_GRACE_MS - 60_000) / 1000);
    const old = { _id: mongoose.Types.ObjectId.createFromTime(oldSeconds) };
    expect(isWithinMfaEnrollmentGrace(old)).toBe(false);
    expect(isWithinMfaEnrollmentGrace({})).toBe(false);
  });

  it('flags MFA setup only when the org requires it and the user has not enrolled', () => {
    expect(needsMfaEnrollment({ security: { mfaRequired: true } }, { mfa: { enabled: false } })).toBe(true);
    expect(needsMfaEnrollment({ security: { mfaRequired: true } }, { mfa: { enabled: true } })).toBe(false);
    expect(needsMfaEnrollment({ security: { mfaRequired: false } }, {})).toBe(false);
    expect(needsMfaEnrollment(null, {})).toBe(false);
  });
});

describe('assertLoginAllowed with mfaRequired', () => {
  const Tenant = require('../models/Tenant');
  const { assertLoginAllowed } = require('../services/tenantSecurityService');

  it('lets a new user in to enrol, blocks an old unenrolled user', async () => {
    const tenant = await Tenant.create({
      name: `MFA ${Date.now()}`, slug: `mfa-${Date.now()}`, contactEmail: `mfa-${Date.now()}@coreknot-test.local`,
      security: { mfaRequired: true },
    });
    const req = { ip: '127.0.0.1', headers: {} };
    const fresh = { _id: new mongoose.Types.ObjectId(), tenantId: tenant._id, mfa: { enabled: false } };
    await expect(assertLoginAllowed({ req, user: fresh, authMethod: 'clerk' })).resolves.toBeTruthy();
    const oldSeconds = Math.floor((Date.now() - MFA_ENROLLMENT_GRACE_MS - 60_000) / 1000);
    const old = { _id: mongoose.Types.ObjectId.createFromTime(oldSeconds), tenantId: tenant._id, mfa: { enabled: false } };
    await expect(assertLoginAllowed({ req, user: old, authMethod: 'clerk' })).rejects.toMatchObject({ code: 'MFA_SETUP_REQUIRED' });
    await Tenant.deleteOne({ _id: tenant._id });
  });
});
