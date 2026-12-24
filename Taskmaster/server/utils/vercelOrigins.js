function isVercelAppHost(host) {
  const value = String(host || '').toLowerCase().trim();
  return value.endsWith('.vercel.app');
}

function isVercelAppOrigin(origin) {
  if (!origin) return false;
  try {
    return isVercelAppHost(new URL(origin).hostname);
  } catch {
    return false;
  }
}

/** Strict production blocks previews unless CORS_ALLOW_VERCEL_PREVIEWS=true; staging/dev allow by default. */
function allowVercelPreviewOrigins() {
  const flag = String(process.env.CORS_ALLOW_VERCEL_PREVIEWS || '').trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  const { isStrictProduction } = require('./deployTier');
  return !isStrictProduction();
}

/** Comma list of host suffixes for this project's previews, e.g. "-myteam.vercel.app,taskmaster-sand.vercel.app". */
function vercelPreviewSuffixes() {
  return String(process.env.CORS_VERCEL_PREVIEW_SUFFIXES || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Any account can deploy to *.vercel.app, so a bare wildcard would let third-party sites make credentialed
 * requests. In strict production a preview origin must match CORS_VERCEL_PREVIEW_SUFFIXES; other tiers keep
 * the wildcard unless suffixes are configured.
 */
/** Origins of the operator-configured frontend (FRONTEND_URL / CLIENT_URL) are always trusted. */
function configuredFrontendOrigins() {
  return [process.env.FRONTEND_URL, process.env.CLIENT_URL]
    .map((value) => {
      try {
        return new URL(String(value || '').trim()).origin.toLowerCase();
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function isAllowedVercelPreviewOrigin(origin) {
  if (!isVercelAppOrigin(origin)) return false;
  const url = new URL(origin);
  if (configuredFrontendOrigins().includes(url.origin.toLowerCase())) return true;
  const host = url.hostname.toLowerCase();
  const suffixes = vercelPreviewSuffixes();
  if (suffixes.length) {
    // Entries starting with "-" or "." match as a suffix (team-scoped preview URLs); others must match exactly.
    return suffixes.some((suffix) => (/^[-.]/.test(suffix) ? host.endsWith(suffix) : host === suffix));
  }
  const { isStrictProduction } = require('./deployTier');
  return !isStrictProduction();
}

module.exports = {
  isVercelAppHost,
  isVercelAppOrigin,
  allowVercelPreviewOrigins,
  isAllowedVercelPreviewOrigin,
};
