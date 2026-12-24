const {
  isVercelAppHost,
  isVercelAppOrigin,
  allowVercelPreviewOrigins,
  isAllowedVercelPreviewOrigin,
} = require('../utils/vercelOrigins');

describe('vercelOrigins', () => {
  const restore = () => {
    delete process.env.CORS_ALLOW_VERCEL_PREVIEWS;
    delete process.env.COREKNOT_DEPLOY_TIER;
    delete process.env.RENDER_SERVICE_NAME;
    delete process.env.NODE_ENV;
    delete process.env.CORS_VERCEL_PREVIEW_SUFFIXES;
    delete process.env.FRONTEND_URL;
    delete process.env.CLIENT_URL;
  };

  afterEach(restore);

  it('detects vercel.app hosts and origins', () => {
    expect(isVercelAppHost('obti37s-projects.vercel.app')).toBe(true);
    expect(isVercelAppHost('tsccoreknot.com')).toBe(false);
    expect(isVercelAppOrigin('https://obti37s-projects.vercel.app')).toBe(true);
  });

  it('blocks vercel previews on strict production unless explicitly enabled', () => {
    process.env.COREKNOT_DEPLOY_TIER = 'production';
    delete process.env.CORS_ALLOW_VERCEL_PREVIEWS;
    expect(allowVercelPreviewOrigins()).toBe(false);
    process.env.CORS_ALLOW_VERCEL_PREVIEWS = 'true';
    expect(allowVercelPreviewOrigins()).toBe(true);
  });

  it('allows vercel previews on staging by default', () => {
    process.env.COREKNOT_DEPLOY_TIER = 'staging';
    delete process.env.CORS_ALLOW_VERCEL_PREVIEWS;
    expect(allowVercelPreviewOrigins()).toBe(true);
    process.env.CORS_ALLOW_VERCEL_PREVIEWS = 'false';
    expect(allowVercelPreviewOrigins()).toBe(false);
  });

  it('allows vercel previews in local development by default', () => {
    process.env.NODE_ENV = 'development';
    delete process.env.COREKNOT_DEPLOY_TIER;
    delete process.env.CORS_ALLOW_VERCEL_PREVIEWS;
    expect(allowVercelPreviewOrigins()).toBe(true);
  });

  it('does not trust arbitrary vercel.app origins on strict production', () => {
    process.env.COREKNOT_DEPLOY_TIER = 'production';
    expect(isAllowedVercelPreviewOrigin('https://attacker-site.vercel.app')).toBe(false);
    expect(isAllowedVercelPreviewOrigin('https://tsccoreknot.com')).toBe(false);
  });

  it('trusts configured preview suffixes and the configured frontend on strict production', () => {
    process.env.COREKNOT_DEPLOY_TIER = 'production';
    process.env.CORS_VERCEL_PREVIEW_SUFFIXES = '-myteam.vercel.app, exact-app.vercel.app';
    expect(isAllowedVercelPreviewOrigin('https://app-git-feature-myteam.vercel.app')).toBe(true);
    expect(isAllowedVercelPreviewOrigin('https://exact-app.vercel.app')).toBe(true);
    expect(isAllowedVercelPreviewOrigin('https://notexact-app.vercel.app')).toBe(false);
    expect(isAllowedVercelPreviewOrigin('https://attacker-site.vercel.app')).toBe(false);
    delete process.env.CORS_VERCEL_PREVIEW_SUFFIXES;
    process.env.FRONTEND_URL = 'https://my-frontend.vercel.app/';
    expect(isAllowedVercelPreviewOrigin('https://my-frontend.vercel.app')).toBe(true);
  });

  it('keeps the vercel.app wildcard outside strict production', () => {
    process.env.COREKNOT_DEPLOY_TIER = 'staging';
    expect(isAllowedVercelPreviewOrigin('https://any-preview.vercel.app')).toBe(true);
  });
});
