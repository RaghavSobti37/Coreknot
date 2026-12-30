---
name: coreknot-check
description: Run the full CoreKnot quality gate before anything is pushed to staging or main — security, backend and design/frontend checks in one pass. Use when asked to "check", "verify", "review before push", "is this ready for main", or after changing CoreKnot code (Taskmaster/server, Taskmaster/client, routes, auth, tenants, Shows).
---

# CoreKnot check (security + backend + design)

One gate, three lenses. Automated steps first, then a focused human-style review using the
vendored skills in `.claude/skills/`. Nothing goes to `main` until every automated step passes
and every review finding marked **must fix** is fixed.

## 0. Where code goes

`feature branch → staging (test on the staging API) → PR staging → main → CI → production deploy`.
Never push straight to `main`. Production deploys only after CI is green on `main`.

## 1. Automated gate (must be green)

```bash
npm run check:quick   # while iterating — security tests, lint, build, drift checks
npm run check         # before opening the PR — everything CI runs, incl. full Jest + client tests
npm run check -- --only=security   # or backend / frontend
```

`scripts/coreknot-check.mjs` runs, and CI (`.github/workflows/ci.yml`, job `coreknot-check`) mirrors:

| Group | Step |
|---|---|
| Security | committed-exposure scan, secrets audit, `npm audit` (critical) server + client, tenant-bypass static suite, locked brand zones, auth / tenant-isolation / Shows security tests |
| Backend | OpenAPI drift, full server Jest suite with coverage |
| Frontend & design | client lint, client unit tests, production build, generated-docs drift |

If a step fails: read its output, fix the cause, rerun that group. Do not skip or weaken a check
to make it pass (no `--no-verify`, no deleting tests, no lowering thresholds).

## 2. Security review (skills: `security-review`, `web-perimeter-owasp-2025-audit`)

Review the diff (`git diff origin/main...HEAD`) with the `security-review` checklist, then these
CoreKnot rules — each is a **must fix** if violated:

- **Tenant isolation.** Every model has `tenantPlugin`. Routes never call `bypassTenant`; cross-tenant
  lookups live in a service listed in `infrastructure/database/bypassTenantPolicy.js` with a reason.
  New features get a test that a user of org B gets **404** for org A's records.
- **Input.** Whitelist fields (see `domains/shows/services/showService.js`). Reject objects where a
  string is expected (NoSQL injection), cap lengths, validate ObjectIds (return 404, never 500),
  allow only `http(s)` links.
- **Auth.** Every non-public router does `router.use(protect)` + a page-access guard. Public routes are
  rate-limited and expose only what the outside party needs (no fees, contacts, tenant ids).
- **Secrets.** Store hashes of share tokens, never the token. Never log or return secrets. Real keys
  only in Render/Vercel env, never in git (incl. `render.yaml` values).
- **Client IPs.** Use `req.ip` (trust proxy = 1). Never trust the first `X-Forwarded-For` entry.
- **Clerk.** Creating a user must create the matching Clerk login with the same temporary password;
  deleting a user must delete the Clerk login. Surface partial failures to the admin.

For a deployed environment (staging URL), run the passive header/perimeter checks from
`web-perimeter-owasp-2025-audit` against it — staging only, never hammer production.

## 3. Backend review (skills: `backend-patterns`, `api-design`, `error-handling`)

- Routes are thin; validation + business rules live in `domains/<area>/services/`.
- Status codes: 400 bad input, 401 no session, 403 no permission, 404 not found / other tenant,
  409 workflow gate (e.g. video byte before 50% payment). Errors are `{ error: "plain sentence" }`.
- No unbounded lists: `limit()` reads, cap arrays (itinerary, change logs, versions).
- Async handlers wrapped (`asyncHandler`); no swallowed errors except clearly best-effort side
  effects (notifications), which must log.
- Every new endpoint has a Jest test (happy path + permission + tenant isolation + bad input).
  Note: `tests/setup.js` wipes the DB after **each** test — seed in `beforeEach`.

## 4. Design review (skills: `frontend-design-direction`, `make-interfaces-feel-better`, `accessibility`)

Follow `docs/design/DESIGN-REFERENCE.md` and its quick checklist. Must fix:

- Uses CoreKnot primitives (`components/ui`) and CSS variables — no new colours or one-off styles.
- Every input has a visible label or `aria-label`; buttons have text or `aria-label`; focus is visible.
- Empty, loading and error states exist and say what to do next.
- Dates shown as DD/MM/YYYY via `utils/dateDisplay.js`.
- Copy is plain and specific ("Locked until 50% of the fee is received"), no jargon.

## 5. Report

Summarise as: automated gate (pass/fail per group), then findings grouped **must fix / should fix /
nit**, each with `file:line` and the fix. Only call it ready for `main` when the gate is green and
there are no open **must fix** items.
