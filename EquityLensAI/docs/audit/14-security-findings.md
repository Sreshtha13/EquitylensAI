# EquityLensAI — Security Findings

**Audit date:** 2026-12-29 (IST)  
**Mode:** Read-only. No production code modified.  
**Live JWT / RLS matrix against Postgres:** **UNVERIFIED** (`liveRlsIsolation.test.ts` is a skip unless `LIVE_RLS_TEST=1`).  
**Secrets:** none reproduced.

Tests run this pass: `securityCrossUser.test.ts` 5/5 pass (memory stores + test headers); `rlsInventory.test.ts` 3/3 pass; `migrationInventory.test.ts` **failed** `RLS not enabled for dividend_events`.

---

## 1. Authentication

| Control | Implementation | Assessment |
|---------|----------------|------------|
| Token type | `Authorization: Bearer` only; no cookie session | Matches OpenAPI BearerAuth |
| Verification | Server calls Supabase `GET /auth/v1/user` with user token + service-role `apikey`; 10s timeout | Correct for Supabase; network-dependent; failures become 401 |
| Local JWT crypto | None (`jsonwebtoken` not used) | Acceptable if Supabase remains source of truth |
| Test bypass | `x-test-user-id` and `mock-token-*` only if `NODE_ENV === 'test'` | Must never ship `NODE_ENV=test` |
| Optional auth | Only `POST /api/v1/ai/research` | Invalid Bearer still 401 |
| Logout | Does not require `requireAuth` | Low risk; token revoke best-effort |

**Finding SEC-AUTH-001 (Medium):** Auth verification outage is reported as 401 (`Authentication service unavailable or timed out`), which can look like a bad token.

**Recommended fix:** Use 503 for upstream auth timeout; keep 401 for rejected tokens.

---

## 2. Authorization and admin

| Finding | Severity | Evidence | Recommended fix |
|---------|----------|----------|-----------------|
| **SEC-ADMIN-001** No admin role | **Critical** | `adminRoutes.ts` only `requireAuth`; no `requireAdmin` in backend | Add role/allow-list middleware; 403; keep paths |
| **SEC-ADMIN-002** Any user can enqueue ingest | **High** | `POST /news/ingest`, `POST /stocks/ingest`, instrument historical backfill, admin job POSTs | Same operator gate |
| **SEC-ADMIN-003** Any user can run global alert evaluation | **High** | `alertsController.evaluateAlerts` → `alertScheduler.runEvaluation()` over all enabled rules | Admin-only or scope to `req.user.id` |
| OpenAPI Admin tag | Medium | Documents Bearer only, not operator role | After code fix, document 403 |

There is no separate authorization layer beyond “has a valid user JWT” vs public.

---

## 3. User-level data isolation

Application DB access uses the **Supabase service role** (`postgrest.ts`). RLS is **not** the primary enforcement path for API traffic. Isolation depends on every query including `user_id=eq.${req.user.id}` (or equivalent ownership check).

| Area | Pattern | Risk |
|------|---------|------|
| Portfolios / transactions | `getById(id, userId)` | Good on core repo |
| Watchlists | Load by user then items | `listWatchlistItems` by id only — caller-dependent |
| Alerts / notifications / research / copilot / valuation models | User id on reads/writes | Cross-user tests cover memory mode |
| Phase 5 brokers | List filters `user_id` + `portfolio_id` | Delete checks memory owner then DB delete by user |
| Calendar reminders | Memory filter by userId | No DB |
| Risk flags | Public by flag id | Market data, not user portfolio |
| Alert scheduler | Reads all enabled rules | Required for jobs; must not be user-triggerable globally |

`securityCrossUser.test.ts` does **not** prove live PostgREST isolation.

**Recommended fix:** Expand live RLS/JWT tests; code-review every new repository method for `user_id`.

---

## 4. RLS compatibility

Backend service role **bypasses RLS**. RLS still matters for any direct Supabase client, leaked anon key, or future user-scoped PostgREST.

Phase 5 migration `20261231120000_phase5_portfolio_market_intelligence.sql`:

| Table | ENABLE RLS | Policies |
|-------|------------|----------|
| `broker_accounts`, `dividend_receipts`, `tax_lots`, `tax_calculations`, `event_subscriptions`, `event_reminders`, `portfolio_import_batches` | Yes | Owner `auth.uid() = user_id` |
| `dividend_events` | **No** | `SELECT using (true)` created anyway |
| `investment_events` | **No** | `SELECT using (true)` |
| `tax_rule_versions` | **No** | `SELECT using (true)` |
| `alert_execution_runs` | **No** | None |

`migrationInventory.test.ts` fails on the first created table lacking enable (`dividend_events`). Subsequent tables would fail the same assertion.

`PRIVATE_TABLES` in `migrationInventory.ts` **does not list** Phase 5 private tables (`broker_accounts`, `tax_lots`, …), so owner-policy inventory will not catch those regressions.

Public-read policies `using (true)` on market calendar tables are acceptable **after** RLS is enabled, if writes remain service-role only.

**Recommended fix:** New migration: `ENABLE ROW LEVEL SECURITY` on the four tables; add `alert_execution_runs` service-role policy; extend `PRIVATE_TABLES`. Do not edit applied migration files.

Hardening already present: `20261225100000_rls_ownership_hardening.sql`; ingestion job RPCs revoked from `anon`/`authenticated`.

---

## 5. Input sanitization and injection

| Control | Finding |
|---------|---------|
| `sanitizeRequest` | Strips prototype-pollution keys only; no HTML sanitizer |
| Zod | Present on most write routes; absent on calendar, brokers, some valuation POSTs |
| SQL injection | No raw SQL client in `backend/src`; PostgREST filters use `encodeURIComponent` on ids |
| HPP | Enabled |
| Body size | 100kb JSON; PDF upload 10MB via multer |
| PDF | MIME/extension + `%PDF` magic |

Residual risk: PostgREST filter injection if a future query concatenates unsanitized input without encoding. Current id filters inspected use encoding.

News HTML is stripped in repository mappers.

---

## 6. Sensitive information leakage

| Surface | Auth | Leak |
|---------|------|------|
| `GET /api/v1/metrics` | Public | HTTP stats, provider metrics, job errors (truncated), AI token totals, memory |
| `GET /api/v1/health/dependencies` | Public | Dependency configuration and scheduler timings |
| `GET /api/v1/financial/cache-stats` | Public | Cache internals |
| `GET /stocks/ingest/status`, `/news/status` | Public | Ingest operational state |
| Error `details` | Any client | Zod flatten; AppError details |
| Production logs | Server | Stack trimmed vs non-prod |
| OpenAPI / docs | Public | Full route map including admin |

CORS (`app.ts`): allows configured origins, `*`, and any `*.onrender.com` / `*.vercel.app` with `credentials: true`.

Helmet CSP allows `'unsafe-inline'` and `'unsafe-eval'` for Scalar docs.

**Recommended fix:** Protect metrics/dependencies/cache-stats; tighten CORS in production; avoid `*` with credentials.

---

## 7. Unauthenticated expensive or mutating endpoints

| Endpoint | Risk |
|----------|------|
| `POST /api/v1/risk/company/:companyId/evaluate` | CPU + upstream financial/news fetch |
| `GET /api/v1/calendar/events/ingest/:symbol` | Writes investment events |
| `POST /api/v1/screener/run`, AI screener/research/compare | Cost; AI limiter on some |
| `GET /news/:id/summarize`, announcement summarize | Gemini cost, no AI limiter |
| Public financial/quote APIs | Expected for product; rely on general rate limit |

General rate limiter is per-process memory and IP-keyed (runs before auth).

---

## 8. API access control summary

| Class | Examples | Current gate |
|-------|----------|--------------|
| Public read | Quotes, financials, news, screener run, compare, risk GET, calendar events | Rate limit only |
| User private | Portfolios, watchlists, alerts, copilot, valuation models, research | Bearer |
| Privileged ops | Admin, ingest, global alert evaluate | Bearer only (**insufficient**) |
| Docs | `/docs`, OpenAPI | Public |

---

## 9. Positive controls

- Helmet, CORS callback, compression, HPP, request IDs.
- Auth endpoints throttled 30/min.
- JSON body cap 100kb.
- Watchlist/portfolio ownership checks on primary paths.
- Ingestion job claim RPC not granted to anon/authenticated.
- Test auth bypass gated on `NODE_ENV === 'test'`.
- Forgot-password returns a generic message.
- PDF upload validates magic bytes.

---

## 10. Recommended security sequence

1. Implement operator authorization on `/admin`, ingest, and global `/alerts/evaluate`.
2. Enable RLS on remaining Phase 5 tables (new migration).
3. Authenticate or lock calendar ingest and risk evaluate.
4. Restrict metrics and dependency endpoints.
5. Add Zod on remaining writes (reduces 500s and abuse).
6. Flesh out `liveRlsIsolation.test.ts` on staging with two real users.
7. Production CORS allow-list without suffix wildcards if credentials stay enabled.

No working public read APIs need to be removed to apply these controls.
