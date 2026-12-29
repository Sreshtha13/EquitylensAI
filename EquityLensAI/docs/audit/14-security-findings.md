# EquityLensAI — Security Findings

**Date:** 2026-12-30  
**Companion:** [11-backend-api-audit.md](./11-backend-api-audit.md)

No secret values are included. Environment variable **names** appear only where needed to describe configuration.

Live unauthenticated checks: private routes returned **401**. Admin unauthenticated returned **401**. That does **not** prove admin authorization, because any valid user token is sufficient in source.

Authenticated two-user live isolation was **not** re-run in this pass. `securityCrossUser.test.ts` passed in Vitest.

---

## P0

### SEC-001 Admin routes accept any authenticated user

| Field | Detail |
|---|---|
| Endpoint | `/api/v1/admin/*` |
| File | `backend/src/routes/adminRoutes.ts` |
| Problem | Router uses `requireAuth` only. `requireAdmin` does not exist. |
| Expected | Admin role, allowlist, or separate operator credential. |
| Actual | Any logged-in user can list jobs, enqueue stock-master/EOD, read data-quality and provider health. OpenAPI documents BearerAuth only. |
| Priority | P0 |
| Recommended fix | Add admin authorization middleware. Keep paths and payloads. |

### SEC-002 Public calendar ingestion

| Field | Detail |
|---|---|
| Endpoint | `GET /api/v1/calendar/events/ingest/:symbol` |
| File | `backend/src/routes/calendarRoutes.ts` lines 15–16 |
| Problem | Write/ingest registered before `requireAuth`. |
| Expected | Admin or internal worker. |
| Actual | Unauthenticated callers can trigger ingest. Not invoked in this audit. |
| Priority | P0 |
| Recommended fix | Require admin. Prefer POST. Keep GET as deprecated alias until clients move. |

### SEC-003 Service role bypasses RLS

| Field | Detail |
|---|---|
| Endpoint | All durable API persistence |
| File | `backend/src/db/postgrest.ts` |
| Problem | PostgREST calls use the service role for `apikey` and `Authorization`. |
| Expected | User JWT + RLS, or service role with mandatory `user_id` filters and audits. |
| Actual | RLS policies in SQL do not constrain the API. Isolation depends on repository filters. Health text still says “PostgREST + RLS”. |
| Priority | P0 |
| Recommended fix | Keep service role if required for jobs. Add repository lint/tests for every private table. Correct health description. Enable RLS on `dividend_events` (policy exists; inventory test failed ENABLE RLS). |

### SEC-004 Jobs stuck and privileged ingest defaults

Covered with processing impact in document 15. Security angle: any user can enqueue historical backfill / news / stocks ingest while admin is login-only.

---

## P1

### SEC-005 Global alert evaluation

| Field | Detail |
|---|---|
| Endpoint | `POST /api/v1/alerts/evaluate` |
| File | `alertsController.evaluateAlerts` → `alertScheduler.runEvaluation` → `getAllEnabledRules` |
| Problem | Authenticated user triggers evaluation of every tenant’s enabled rules. |
| Expected | Evaluate caller’s rules, or admin/cron only. |
| Actual | Global side effects: quotes, events, notifications. |
| Priority | P1 |
| Recommended fix | Scope to `req.user.id` for this route. Keep scheduler internal. |

### SEC-006 User-triggered ingestion

| Field | Detail |
|---|---|
| Endpoints | `POST /news/ingest`, `POST /stocks/ingest`, `POST /instruments/:id/ingest/historical-prices` |
| Problem | `requireAuth` without admin. |
| Expected | Operators/workers. |
| Actual | Any user can impose provider and DB load. |
| Priority | P1 |
| Recommended fix | Admin gate. |

### SEC-007 Incomplete account deletion

| Field | Detail |
|---|---|
| Endpoint | `DELETE /api/v1/users/me` |
| File | `backend/src/db/userRepository.ts` `deleteAllUserData` |
| Problem | Deletes watchlists, favorites, preferences, profile. |
| Expected | Remove portfolios, transactions, alerts, notifications, research, copilot, documents, valuation models, saved screens/comparisons, calendar subscriptions. |
| Actual | Residual PII/financial rows can remain after auth user deletion. |
| Priority | P1 |
| Recommended fix | Cascade or explicit deletes for every user-owned table. |

### SEC-008 CORS allows any `*.vercel.app` / `*.onrender.com`

| Field | Detail |
|---|---|
| File | `backend/src/app.ts` |
| Problem | Suffix allowlist with `credentials: true`. |
| Expected | Explicit `FRONTEND_URL` / `CORS_ORIGIN` list. |
| Actual | Attacker-controlled preview hosts on those platforms are accepted. |
| Priority | P1 |
| Recommended fix | Remove suffix wildcards unless required; keep configured origins. |

### SEC-009 Registration admin fallback

| Field | Detail |
|---|---|
| File | `backend/src/services/authService.ts` |
| Problem | On signup failure, non-production or email rate-limit can create an admin-confirmed user. |
| Expected | Narrow, explicit development flag. |
| Actual | Staging not labeled production can auto-confirm accounts. |
| Priority | P1 |
| Recommended fix | Require an explicit allow flag; never key off generic failure. |

### SEC-010 Public expensive endpoints

| Field | Detail |
|---|---|
| Endpoints | `POST /screener/run`, `POST /ai/screener`, `POST /ai/research`, `POST /compare/ai-analysis`, `POST /risk/company/:id/evaluate`, `GET /news/:id/summarize`, announcement summarize |
| Problem | Internet-callable compute/AI with IP rate limits only. |
| Expected | Auth and/or strict quotas for costed operations. |
| Actual | Public by design for product demo; abuse/cost risk. |
| Priority | P1 |
| Recommended fix | Keep public read quotes. Require auth or tighter AI limits for generate/evaluate. |

### SEC-011 Public risk evaluate writes

| Field | Detail |
|---|---|
| Endpoint | `POST /api/v1/risk/company/:companyId/evaluate` |
| Problem | Unauthenticated evaluation persists flags. |
| Expected | Auth or internal. |
| Actual | Public POST. |
| Priority | P1 |
| Recommended fix | Require auth; keep GET summary public after persistence is fixed. |

---

## P2

### SEC-012 JWT verification model

| Field | Detail |
|---|---|
| File | `backend/src/middleware/requireAuth.ts` |
| Finding | Bearer token verified by calling Supabase user endpoint with service role `apikey`. No local JWT verify. Test bypass headers exist only when `NODE_ENV=test`. |
| Expected | Document this. Ensure test bypass cannot enable in production (`NODE_ENV` check is present). |
| Priority | P2 |
| Recommended fix | Keep remote verify; add timeout; fail closed. |

### SEC-013 In-memory rate limits

| Field | Detail |
|---|---|
| File | `backend/src/middleware/rateLimit.ts`, `aiRateLimit.ts` |
| Finding | Per-process stores. AI limit keyed by IP. |
| Priority | P2 |
| Recommended fix | Shared store if scaled horizontally. |

### SEC-014 Duplicate unversioned mount

| Field | Detail |
|---|---|
| File | `backend/src/app.ts` |
| Finding | Live `GET /health` and `GET /metrics` succeeded without `/api/v1`. |
| Priority | P2 |
| Recommended fix | Keep until clients migrate; then unmount. |

### SEC-015 Public operational endpoints

| Field | Detail |
|---|---|
| Endpoints | `GET /metrics`, `GET /news/status`, `GET /stocks/ingest/status`, `GET /financial/cache-stats` |
| Finding | Recon and ops leakage. Live metrics and ingest status returned 200. |
| Priority | P2 |
| Recommended fix | Auth or network restriction in production. |

### SEC-016 Delete account without password re-entry

| Field | Detail |
|---|---|
| Endpoint | `DELETE /users/me` |
| Finding | Bearer token + `DELETE_ACCOUNT` confirmation. Stolen session can delete. |
| Priority | P2 |
| Recommended fix | Re-auth or recent-login check. |

### SEC-017 Reset-password error passthrough

| Field | Detail |
|---|---|
| File | `authService.resetPassword` |
| Finding | Upstream provider message may reach the client. |
| Priority | P2 |
| Recommended fix | Generic client error; log provider detail server-side. |

### SEC-018 Sanitization scope

| Field | Detail |
|---|---|
| File | `sanitizeRequest.ts` |
| Finding | Drops prototype-pollution keys. Not HTML sanitization. News excerpts previously leaked truncated HTML on the frontend. |
| Priority | P2 |
| Recommended fix | Sanitize stored excerpts at ingest. |

### SEC-019 Helmet CSP unsafe-inline/eval

| Field | Detail |
|---|---|
| File | `app.ts` |
| Finding | Needed for Scalar docs; weakens CSP for the API host. |
| Priority | P2 |
| Recommended fix | Scope relaxed CSP to `/docs` only. |

### SEC-020 Scheduler status for any user

| Field | Detail |
|---|---|
| Endpoint | `GET /alerts/scheduler-status` |
| Finding | Authenticated users can read scheduler internals. |
| Priority | P2 |
| Recommended fix | Admin. |

---

## P3

### SEC-021 SQL injection

No raw SQL string execution in `backend/src`. PostgREST filters encode interpolated ids. Residual risk sits in SQL RPCs (`screen_financial_companies`, job claim), which are parameterized.

### SEC-022 Logging

Pino redacts secrets. Production error handler avoids stacks in responses. Non-production logs full errors.

### SEC-023 OpenAPI public

Full catalog at `/openapi.json` is expected for docs and aids reconnaissance.

### SEC-024 Portfolio transaction helper

`getAllTransactionsForPortfolio` filters by `portfolio_id` only. Safe if callers check ownership first. Defense in depth: add `user_id` to the query.

---

## Positive controls

- Private routers return 401 without a token (live).
- Auth routes have a dedicated limiter.
- Password rules on register/reset.
- Forgot-password uniform success message.
- JSON body 100kb cap, `hpp`, helmet, request ids.
- Cross-user tests for watchlists, portfolios, valuation, research.
- Screener RPC granted to service role.
- Job RPCs revoked from `anon`/`authenticated`.

---

## RLS compatibility

| Table class | RLS in SQL | API enforcement |
|---|---|---|
| User private tables | Owner policies exist for many | App `user_id` filters; service role bypass |
| `dividend_events` | Read policy `using (true)`; inventory test says RLS not enabled | Public market data pattern |
| `ingestion_jobs` | Service role RPCs | Admin HTTP currently any user |
| `red_flags` | Global company data | Public read; live persistence failed |

Live two-user RLS test (`liveRlsIsolation.test.ts`) skipped or did not perform two-user writes in the default suite (1 test, 3ms). Treat live RLS as **unverified**.

---

## Recommended order

1. Admin middleware; lock calendar ingest.  
2. Scope alert evaluate; admin-gate ingest.  
3. Complete account deletion.  
4. Tighten CORS.  
5. Enable/verify RLS on remaining tables even though the API uses service role.  
6. Restrict public ops endpoints in production.
