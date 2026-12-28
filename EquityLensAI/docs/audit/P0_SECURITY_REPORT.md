# EquityLensAI — P0 Security Report

**Date:** 2026-12-24  
**Scope:** Authentication, authorization, RLS, CORS, secrets handling, and private-data isolation.  
**Constraint:** No production secrets were modified. Private table contents were not dumped.

## Authentication lifecycle

| Check | Evidence | Result |
|---|---|---|
| Invalid credentials | Browser login showed “Invalid login credentials”. `authLifecycle.test.ts` expects 401 | Pass in tested paths |
| Missing session | `GET /api/v1/auth/session` and protected APIs return 401 without Bearer token | Pass |
| Invalid/expired token | Test uses invalid Bearer token and expects 401 | Pass in test env |
| Logout | `authService.logout` now throws if the identity provider fails. Lifecycle test logs out, then unauthenticated watchlist access returns 401 | Partial — test does not prove the previous access token is rejected by Supabase |
| Password recovery UI | `/forgot-password` and `/reset-password` exist. Reset page warns and disables submit without a token | UI present; live email/token single-use not executed |
| Password reset without token | API returns 401 | Pass |
| Register/login against live IdP | Not executed in browser, to avoid creating live accounts | Not verified |
| Token refresh | No frontend refresh flow; no `/auth/refresh` route | Gap |
| Test auth bypass | `x-test-user-id` and `mock-token-*` only when `NODE_ENV=test` | Source-verified; production bypass not live-tested |

## Authorization

Unauthenticated live probes on 2026-12-24:

| Endpoint | Status |
|---|---|
| `/api/v1/portfolios` | 401 |
| `/api/v1/watchlists` | 401 |
| `/api/v1/favorites` | 401 |
| `/api/v1/alerts` | 401 |
| `/api/v1/notifications` | 401 |
| `/api/v1/users/me` | 401 |
| `/api/v1/research` | 401 |
| `/api/v1/screener/saved` | 401 |
| `/api/v1/compare/saved` | 401 |
| `POST /api/v1/news/ingest` | 401 |
| `POST /api/v1/stocks/ingest` | 401 |

Frontend hiding is not treated as authorization. Backend `requireAuth` is the API control.

Cross-user isolation tests in `securityCrossUser.test.ts` passed for watchlists, portfolios, and research using the test memory store and `x-test-user-id`. These tests do **not** exercise live JWTs or PostgreSQL RLS.

## RLS review (source)

Private tables enable RLS and generally restrict rows to `auth.uid()`. Research/saved-screen policies also allow `current_user = 'service_role'`.

Gaps:

1. Backend uses `SUPABASE_SERVICE_ROLE_KEY`, which bypasses RLS. API isolation depends on every repository query filtering by authenticated `user_id`.
2. `watchlist_items` has SELECT/INSERT/DELETE policies and no UPDATE policy. Authenticated direct table updates would be denied; the API uses service role.
3. `screener_runs` has SELECT/INSERT policies only.
4. `portfolio_snapshots` has SELECT only.
5. `user_profiles` ownership uses `auth_user_id`, while most other tables use `user_id`.
6. Live anonymous/authenticated JWT RLS tests were not executed in this pass.

Baseline earlier recorded 0-row anonymous SELECT on private tables. That probe was not repeated here.

## Session storage

Access tokens are stored in `localStorage` (`equitylensai_token`). XSS can expose tokens. No Next.js middleware enforces auth before HTML is served.

## CORS

`backend/src/app.ts` allows:

- configured `FRONTEND_URL` / `CORS_ORIGIN`
- any origin ending in `.onrender.com` or `.vercel.app`
- `*` if configured

This is broader than a strict production allow-list.

## Configuration and secrets

- `FRONTEND_URL` is validated as http(s). Invalid production configuration prevents startup.
- `.env` files remain gitignored. This report contains no secret values.
- `docker-compose.yml` still supplies a fallback `JWT_SECRET` when the variable is unset.
- Readiness payloads observed live did not include connection strings or keys.

## Operational exposure

- `/api/v1/metrics` and `/api/v1/financial/cache-stats` are unauthenticated.
- `/api/v1/health/dependencies` is unauthenticated but sanitized.
- Helmet CSP for docs still allows inline/eval as previously noted.

## Remaining critical security items

1. Live User A / User B JWT tests against Supabase were not executed.
2. Service-role backend access means a missing `user_id` filter would leak cross-tenant data.
3. Backup restore was not demonstrated.
4. CORS allow-list remains broader than explicit frontend origins.

## Acceptance

Unauthenticated access to private APIs is rejected. Cross-user isolation is verified only in the memory-store test environment. Live RLS isolation remains **unverified**. INF-006 is **BLOCKED** for live JWT evidence.
