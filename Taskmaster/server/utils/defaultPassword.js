const { DEV_DEFAULT_PASSWORD } = require('../../shared/defaultPassword');

let productionEphemeralPassword = null;

/**
 * Seed/probe password. The committed DEV_DEFAULT_PASSWORD is public, so it is never handed out in
 * production: there we use DEFAULT_SEED_PASSWORD when set, otherwise a random per-process value.
 */
const getDefaultSeedPassword = () => {
  const fromEnv = String(process.env.DEFAULT_SEED_PASSWORD || '').trim();
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === 'production') {
    if (!productionEphemeralPassword) {
      const { generateSecurePassword } = require('./passwordValidation');
      productionEphemeralPassword = generateSecurePassword(24);
    }
    return productionEphemeralPassword;
  }
  return DEV_DEFAULT_PASSWORD.trim();
};

/** Passwords that must be treated as "still on the default" (force a change at login). */
const getKnownDefaultPasswords = () => [...new Set([getDefaultSeedPassword(), DEV_DEFAULT_PASSWORD.trim()])];

module.exports = {
  DEV_DEFAULT_PASSWORD,
  getDefaultSeedPassword,
  getKnownDefaultPasswords,
};
