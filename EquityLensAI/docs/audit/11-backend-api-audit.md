# EquityLensAI — Backend and API Audit

**Audit date:** 2026-12-29 (IST)  
**Scope:** `backend/src`, `supabase/migrations`, OpenAPI (`backend/src/docs/openapi.ts`, `docs/openapi.json`)  
**Mode:** Read-only. No production application code was modified.  
**Live HTTP against staging/production:** **UNVERIFIED** (no live credentials exercised in this pass).  
**Automated tests executed this pass:** see §8. Results are from `vitest`, not invented.

Related: [12-api-contract-matrix.md](./12-api-contract-matrix.md), [13-service-layer-audit.md](./13-service-layer-audit.md), [14-security-findings.md](./14-security-findings.md), [15-background-processing-audit.md](./15-background-processing-audit.md).

---

## 1. Method

1. Enumerated Express routers from `backend/src/routes/*.ts` and mounts in `backend/src/routes/index.ts` / `app.ts`.
2. Compared registered operations with OpenAPI using `backend/src/docs/routeInventory.ts` and `tests/apiContract.test.ts`.
3. Inspected controllers, validation, auth middleware, repositories, providers, caches, and job workers.
4. Inspected Phase 5 SQL for RLS enablement.
5. Ran a focused Vitest subset (contract, docs, RLS inventory, cross-user, rate limit, jobs, phase 5 unit).

Constraints observed: existing working APIs were not replaced; legacy/duplicate routes were documented rather than removed; credentials are not reproduced here.

---

## 2. Backend topology

| Layer | Location | Notes |
|-------|----------|--------|
| HTTP app | `backend/src/app.ts` | Helmet, CORS, compression, 100kb JSON, HPP, prototype sanitizer, request logger, in-memory general rate limiter |
| API mount | `/api/v1` **and** unversioned `v1Router` | Every v1 route is also served without `/api/v1` |
| Auth | `middleware/requireAuth.ts` | Bearer token verified via Supabase `GET /auth/v1/user` |
| Persistence | `db/postgrest.ts` | Service-role PostgREST, 10s timeout, **no retry** |
| Cache | `market/cache/*` | Process-local `MemoryCache`; Redis flag never enabled |
| Jobs | `server.ts` | Alert scheduler always (non-test); financial worker only if `FINANCIAL_DATA_WORKER_ENABLED` |

**Route modules (26):** health, auth, users, research, copilot, risk, valuation, portfolios, calendar, screener, compare, alerts, notifications, stocks, instruments, data, admin, market, financial, ai, watchlists, favorites, news, announcements, plus docs UI outside `v1Router`.

**Inventory helper gap:** `routeInventory.ts` `ROUTER_MOUNTS` omits `calendarRoutes.ts`. Calendar operations are therefore invisible to the automated OpenAPI drift test.

**Counts from this pass (tsx inventory):**

| Metric | Value |
|--------|------:|
| Operations returned by `inventoryRegisteredApiRoutes()` | 210 |
| Calendar operations included in that inventory | **0** |
| OpenAPI path keys in `openApiSpec.paths` | 162 |
| Calendar paths in OpenAPI | **0** (`grep '/api/v1/calendar'` on `openapi.ts`: no matches) |

---

## 3. Module-by-module verdict

Status key: **IMPLEMENTED** = route + service exist; **PARTIAL** = works with material gaps; **MISSING** = requested capability has no dedicated API; **TESTED** = covered by automated tests in-repo (not live-prod).

| Module | Status | Auth | Persistence | Primary gaps |
|--------|--------|------|-------------|--------------|
| Authentication | IMPLEMENTED / TESTED | Mixed | Supabase Auth | Signup/login fetches lack explicit timeout; logout does not require a valid session |
| Authorization | PARTIAL | JWT only | App-layer `user_id` | **No admin role**; service role bypasses RLS |
| Market data | IMPLEMENTED | Public | Cache + optional DB observations | Yahoo client has no timeout; stale fallback; dual `/stocks` vs `/instruments` |
| Instrument management | IMPLEMENTED | Public read; ingest auth | Canonical DB + memory master | Parallel legacy `/stocks` surface |
| Financial data / statements / metrics | IMPLEMENTED | Public | Yahoo + 4h cache | Single provider; no Yahoo timeout |
| Screener | IMPLEMENTED / TESTED | Public run; saved auth | DB + AI | Two run surfaces (`/screener/run` vs `/ai/screener`) |
| Stock comparison | IMPLEMENTED / TESTED | Public compare; saved auth | DB for saved | Duplicate AI analysis routes |
| Watchlists / favorites | IMPLEMENTED / TESTED | Auth | DB | Isolation tests are memory-store, not live RLS |
| News | IMPLEMENTED / TESTED | Public read; ingest auth | DB + RSS | Public Gemini summarize; ingest any signed-in user |
| Corporate actions | IMPLEMENTED | Public | DB or announcement fallback | Silent empty fallback |
| AI research | IMPLEMENTED | Optional auth | Gemini | Cost endpoints public + AI rate limit only |
| Valuation | IMPLEMENTED | Models auth; inputs public | Hybrid memory/DB | Calculate/scenarios/sensitivity lack Zod on body |
| Portfolio / transactions | IMPLEMENTED / TESTED | Auth | Memory-first then DB | Phase 5 intelligence routes missing from OpenAPI |
| Mutual funds | **MISSING** as product API | N/A | `instrument_kind` includes `mutual_fund` | No NAV/AMFI/fund-master endpoints |
| Alerts / notifications | IMPLEMENTED | Auth except supported-types | Memory-first + DB | Global evaluate by any user; email/push not sent (`RESEND_*` unused in `src/`) |
| Calendar | PARTIAL | Events public; subs auth | **Subscriptions/reminders memory-only** | Unauthenticated ingest; OpenAPI absent |
| Administration | PARTIAL | Any authenticated user | Jobs DB | No operator role |
| Health / metrics / docs | IMPLEMENTED / TESTED | Public | In-process metrics | Public metrics and dependency details |

---

## 4. Cross-cutting API behavior

### 4.1 Response envelope

Success: `{ success: true, data }` via `sendSuccess` (`utils/response.ts`).  
Errors: `{ success: false, error: { code, message, details?, requestId?, retryable } }` via `errorHandler.ts`.  
Exception: `GET /health/ready` returns the envelope with HTTP 503 and `success: false` when not ready.

### 4.2 Validation

- Many routers use `validate({ body, query, params })` + Zod.
- Alerts and notifications validate inside controllers (`.parse()`), not route middleware.
- **No Zod on:** calendar writes, broker create, several valuation POST bodies, copilot document upload (multer + service checks), risk `companyId` (ad hoc parse).
- Broker create calls `data.brokerName.trim()` with no prior schema — missing `brokerName` becomes an unhandled TypeError → 500 rather than 400.

### 4.3 Pagination, sorting, filtering

| Area | Pagination | Sort | Filter |
|------|------------|------|--------|
| News / announcements | `page` + `limit` | Provider/repo order | category, exchange, symbol, dates |
| Instruments list | `limit` + `offset` | Not client-selectable | `q`, `exchange` |
| Screener run | `limit`/`offset` on saved run | Request sort in schema | Filter tree |
| Alerts / notifications | `limit` + `offset` | Default repo order | type, enabled, symbol / unread, category |
| Portfolio transactions | `limit` + `offset` | Repo order | symbol, type |
| Copilot sessions | `limit` (max 50) + `offset` | Repo order | none |
| Calendar events | `limit` default 500 | `event_date.asc` | from, to, symbol, exchange, eventType, symbols csv |
| Admin jobs / quality | `limit` capped (200 / 500) | Recent | none |
| Watchlists / portfolios list | **None** (full list) | Created order | none |

No cursor pagination. Large public feeds rely on `limit` caps in Zod where present.

### 4.4 Rate limiting

- Global: 300 req/min, in-memory, **keyed by IP** because the limiter runs in `app.ts` **before** route-level `requireAuth`, so `req.user` is unset.
- Skip rules check `req.path === '/health'` / `'/metrics'`. Mounted paths are `/api/v1/health` and `/api/v1/metrics`, so the skip **does not match** versioned health/metrics (those endpoints are rate-limited). Unversioned `/health` would skip.
- Auth: 30/min on register/login/refresh/forgot/reset.
- AI: per-IP `AI_RESEARCH_RATE_LIMIT` (default 5/min) on selected AI/copilot/screener/compare routes. **Not** applied to `POST /copilot/analysis/bull-bear|peers|risk`, public news/announcement summarize, or `POST /risk/.../evaluate`.
- Limiters are **per process** — not shared across instances.

### 4.5 Duplicate and overlapping endpoints (keep; do not remove without a migration plan)

| Capability | Paths | Notes |
|------------|-------|--------|
| Unversioned mirror | `/*` and `/api/v1/*` | `app.use(v1Router)` after `/api/v1` |
| Market overview | `GET /market` and `GET /market/overview` | Same handler |
| Stock quote | `GET /stocks/:symbol` and `GET /stocks/:symbol/quote` | Same handler |
| Canonical vs legacy market | `/instruments/:id/*` vs `/stocks/:symbol/*` | UUID vs symbol |
| AI comparison | `POST /compare/ai-analysis` and `POST /ai/comparison-analysis` | Same handler |
| Screener metrics | `GET /screener/metrics` vs `GET /ai/screener/metrics` | Different catalogs |
| Screener execute | `POST /screener/run` vs `POST /ai/screener` | Structured vs AI path |
| Providers | `GET /market/providers` vs `GET /data/providers` | Different controllers |
| Discovery JSON | `GET /api/v1/` | Incomplete vs actual mounts (calendar, instruments, data, admin, research omitted or partial) |

Recommended compatibility approach: document both; add `Deprecation`/`Link` headers later; do not delete aliases until clients migrate.

---

## 5. Endpoint-level gaps (highest impact)

Full matrix: [12-api-contract-matrix.md](./12-api-contract-matrix.md).

### 5.1 OpenAPI missing Phase 5 portfolio operations

`tests/apiContract.test.ts` **failed** this pass. Undocumented registered operations:

| Method | Path |
|--------|------|
| GET | `/api/v1/portfolios/{portfolioId}/performance/xirr` |
| GET | `/api/v1/portfolios/{portfolioId}/performance/twr` |
| GET | `/api/v1/portfolios/{portfolioId}/risk` |
| GET | `/api/v1/portfolios/{portfolioId}/tax/capital-gains` |
| GET | `/api/v1/portfolios/{portfolioId}/tax/lots` |
| GET | `/api/v1/portfolios/{portfolioId}/dividends` |
| GET | `/api/v1/portfolios/{portfolioId}/holdings/consolidated` |
| GET | `/api/v1/portfolios/{portfolioId}/import/reconciliation` |
| GET | `/api/v1/portfolios/{portfolioId}/brokers` |
| POST | `/api/v1/portfolios/{portfolioId}/brokers` |
| DELETE | `/api/v1/portfolios/{portfolioId}/brokers/{brokerId}` |

**Fix:** Add these operations to `openapi.ts` and regenerate `docs/openapi.json`. Keep handlers unchanged.

### 5.2 Calendar entirely undocumented and omitted from inventory

| Method | Path | Auth | Gap |
|--------|------|------|-----|
| GET | `/api/v1/calendar/events` | Public | No OpenAPI; `limit` unvalidated (`parseInt`) |
| GET | `/api/v1/calendar/events/ingest/:symbol` | **Public** | Side-effecting ingest without auth |
| GET/POST | `/api/v1/calendar/subscriptions` | Auth | No Zod; **upsert is memory-only** |
| GET/POST | `/api/v1/calendar/reminders` | Auth | No Zod; **list/create memory-only** |

**Fix:** Add `calendarRoutes.ts` to `ROUTER_MOUNTS`; document in OpenAPI; persist subscriptions/reminders to `event_subscriptions` / `event_reminders`; require auth (or admin) on ingest; validate bodies.

### 5.3 Phase 5 repository vs schema

`phase5PortfolioRepository.ts`:

| Method | Production behavior | Gap |
|--------|---------------------|-----|
| `listBrokers` | Returns PostgREST rows as `BrokerAccount[]` | **No snake_case → camelCase mapper** (unlike `portfolioRepository`) |
| `listSubscriptions` | Reads DB | OK read path |
| `upsertSubscription` | Memory map only | Writes never reach `event_subscriptions` |
| `listReminders` / `createReminder` | Memory only | Lost on restart; not multi-instance |
| `listDividendEvents` / receipts / import batches / tax rules | Memory only | DB tables unused on these paths |
| `upsertInvestmentEvent` | `JSON.stringify(event)` camelCase | Table columns are snake_case (`event_type`, `event_date`, …) |

**Fix:** Map rows like core portfolio repo; persist all Phase 5 entities; send PostgREST snake_case payloads. Do not change public URL shapes.

### 5.4 AuthZ gaps on mutating or expensive routes

| Endpoint | Current | Recommended fix |
|----------|---------|-----------------|
| `/api/v1/admin/*` | Any valid JWT | `requireAdmin` (claim or allow-list); 403 otherwise |
| `POST /news/ingest`, `POST /stocks/ingest`, `POST /instruments/:id/ingest/historical-prices` | Any valid JWT | Admin or dedicated ingest role |
| `POST /alerts/evaluate` | Any valid JWT; runs **all users'** rules | Admin only, or evaluate caller’s rules only |
| `POST /risk/company/:companyId/evaluate` | Public | Auth and/or stricter rate limit |
| `GET /calendar/events/ingest/:symbol` | Public write/ingest | Auth + admin |
| `GET /news/:id/summarize`, `GET /announcements/:id/summarize` | Public Gemini | Auth or AI rate limit |
| `GET /metrics`, `/health/dependencies`, `/financial/cache-stats` | Public | Bind to admin or internal network |

### 5.5 Mutual funds

No `/funds`, `/nav`, or AMFI routes exist. Portfolio ledger accepts `instrument_kind: mutual_fund`. Allocation can label mutual funds. **NAV history, expense ratio, and fund search are not implemented.** Frontend `/funds` cannot be backed by a dedicated API until one is added without breaking equity routes.

### 5.6 Notifications delivery

`RESEND_API_KEY` is in env schema. Grep of `backend/src` finds **no Resend client**. Alert evaluation writes in-app notifications only. Email/push preferences can be stored; delivery is not implemented.

---

## 6. Request validation and error handling notes

| ID | Finding | Recommended fix |
|----|---------|-----------------|
| BE-VAL-001 | Calendar POST bodies unvalidated | Zod: symbol, exchange, eventTypes; reminder `eventId` uuid + `remindAt` ISO |
| BE-VAL-002 | Broker POST unvalidated | Zod `brokerName` 1–120; optional label |
| BE-VAL-003 | Admin `limit` uses `Number(...)` without NaN guard | Coerce + clamp via Zod |
| BE-VAL-004 | Valuation `calculate` reads `req.body?.assumptions` without schema | Reuse assumptions record schema |
| BE-VAL-005 | `userRouter.get('/me/watchlist-news', getWatchlistNews)` — handler already wraps `asyncHandler`; acceptable |
| BE-ERR-001 | `AppError.details` returned to clients | Strip internal details in production |
| BE-ERR-002 | Readiness uses custom JSON, not `sendSuccess` | Document as intentional; keep stable |

---

## 7. Database interaction pattern

- Production reads/writes go through PostgREST with the **service role**.
- Core portfolio/alerts/watchlists filter by `user_id` in query strings.
- Many repositories **write memory first**, then DB. If DB fails after memory update, that process diverges until restart.
- **No multi-statement transactions** in application code.
- Test mode uses in-memory stores (`shouldUseMemoryPersistence()` when `NODE_ENV === 'test'`).

---

## 8. Tests executed this audit (not live API)

Command (backend): focused Vitest on contract, docs, RLS, security, rate limit, jobs, phase 5.

| File | Result |
|------|--------|
| `tests/apiContract.test.ts` | **1 failed** / 5 — undocumented Phase 5 portfolio routes (list in §5.1) |
| `tests/docs.test.ts` | 5 passed |
| `tests/migrationInventory.test.ts` | **1 failed** / 7 — `RLS not enabled for dividend_events` |
| `tests/rlsInventory.test.ts` | 3 passed |
| `tests/securityCrossUser.test.ts` | 5 passed (in-memory + test auth headers) |
| `tests/rateLimit.test.ts` | 2 passed |
| `tests/financialDataJobs.test.ts` | 5 passed |
| `tests/phase5PortfolioIntelligence.test.ts` | 5 passed (unit; does not prove DB persistence of reminders) |

**Not run in this pass:** full `npm test`, live Supabase, live Angel/Yahoo/Gemini, authenticated staging matrix.

Prior repo audit (`01-complete-repository-audit.md`) recorded a full suite of 367 tests with 3 failures; that full run was **not repeated** here.

---

## 9. Recommended fix sequence (compatibility-preserving)

1. Document Phase 5 portfolio + calendar routes in OpenAPI; add calendar to `routeInventory.ts`; regenerate static spec. No handler changes.
2. Persist calendar subscriptions/reminders and map Phase 5 DB rows; keep response field names camelCase.
3. Add `requireAdmin` without changing URL paths; return 403 for non-operators.
4. Enable RLS on remaining Phase 5 tables in a **new** migration (do not rewrite applied files).
5. Add Zod to currently unvalidated writes.
6. Auth or rate-limit public expensive endpoints; keep GET read APIs public where product requires it.
7. Deprecate duplicate aliases with headers only after clients are updated.
8. Add mutual-fund NAV APIs as **new** routes; do not overload equity quote contracts.

---

## 10. What this audit did not claim

- Live status codes, latency, or provider freshness in production.
- That every repository `user_id` filter was exhaustively proven against Postgres (cross-user tests used memory stores).
- That OpenAPI response schemas match runtime payloads field-for-field (many operations are summary-level).
