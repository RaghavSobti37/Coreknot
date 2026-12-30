# Staging environment (Vercel branch → staging API)

> **Staging is the one test environment.** Every feature is tried there first, then promoted to
> `main` (production). Nothing goes to `main` without passing the CoreKnot check.

## Day-to-day: test first, then push to production

1. Branch from `main`: `git switch -c feat/my-change origin/main`
2. Build it, then run the gate locally: `npm run check:quick` (fast) or `npm run check` (everything CI runs).
3. Try it on staging: `git push origin feat/my-change:staging` (or open a PR into `staging` and merge).
   CI runs on the `staging` push; **only if CI is green**, `Deploy Render Staging` deploys the staging
   API and Vercel builds the staging preview. Test the feature there with staging data.
4. Happy? Open a PR from your branch into `main`. CI must show **CoreKnot check** green.
5. Merge. CI runs again on `main`; only if green, `Deploy Render` deploys the production API
   (Vercel deploys the frontend from `main`).
6. Keep staging in line with production afterwards: `git push origin main:staging --force-with-lease`
   (only when nobody is mid-test on staging).

GitHub secrets the deploy workflows use: `RENDER_DEPLOY_HOOK_API` (production) and
`RENDER_API_KEY` or `RENDER_DEPLOY_HOOK_STAGING` (staging). Without them the workflow logs a
warning and skips the deploy. In GitHub → Settings → Branches, protect `main` and require the
**CoreKnot check** status.


**Model:** `staging` branch deploys to **Vercel Preview**. Frontend hits **staging Render API** (`coreknot-api-staging`) and **empty `taskmaster_staging` MongoDB** — separate from production.

## Topology

| Component | Staging |
|-----------|---------|
| API | `coreknot-api-staging` (Render, `staging` branch) |
| Redis | `taskmaster-redis-staging` |
| DB | Atlas `taskmaster_staging` (empty — no prod clone) |
| Frontend | Vercel Preview (`staging` branch) |

## One-time setup

1. Create empty `taskmaster_staging` database in Atlas.
2. Add to gitignored `server/.env.render`:
   ```env
   MONGODB_URI_STAGING=mongodb+srv://.../taskmaster_staging
   ```
3. Provision Render services:
   ```bash
   npm run staging:create
   node scripts/restore-staging-render-env.mjs
   npm run staging:deploy -- --wait
   ```
4. Bootstrap DB:
   ```bash
   npm run migrate:up --prefix server
   node scripts/seed-staging-minimal.mjs   # optional admin + tenant
   ```
5. Wire Vercel Preview:
   ```bash
   npm run preview:vercel-env:push
   ```

## Vercel Preview env

```env
VITE_API_URL=https://coreknot-api-staging.onrender.com
RENDER_API_PROXY_URL=https://coreknot-api-staging.onrender.com
```

Update `.cursor/production-hosts.local.json` → `stagingApiUrl` after first deploy.

## Render staging API (required)

| Variable | Value |
|----------|-------|
| `COREKNOT_DEPLOY_TIER` | `staging` |
| `MONGODB_URI` | `.../taskmaster_staging` |
| `REDIS_URL` | `taskmaster-redis-staging` internal URL |
| `CORS_ALLOW_VERCEL_PREVIEWS` | `true` |

**Do not** set `MONGODB_URI_PROD` on staging.

## Flow

```mermaid
flowchart LR
  StagingBranch[staging branch] --> VercelPreview[Vercel Preview]
  VercelPreview --> StgAPI[coreknot-api-staging]
  StgAPI --> StgDB[taskmaster_staging]
  StgAPI --> StgRedis[taskmaster-redis-staging]
  MainBranch[main branch] --> VercelProd[Vercel Production]
  VercelProd --> ProdAPI[CoreKnot-api]
  ProdAPI --> ProdDB[taskmaster_production]
```

## Verify

1. `npm run staging:readiness`
2. Push to `staging` → Vercel preview URL loads
3. Network tab → API calls hit `coreknot-api-staging.onrender.com` (not production)
4. `GET /api/health` → `deployTier: staging`

## Notes

- Staging crons are **not** provisioned (avoids backup/reminder emails against empty DB).
- Free tier cold starts — first request after idle may be slow.
- Blueprint: `render.yaml` staging block documents the mirror (API + Redis only; the Nest service runs in production only).
