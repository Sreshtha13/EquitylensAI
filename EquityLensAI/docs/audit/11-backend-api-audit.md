# EquityLensAI — Backend and API Audit

**Date:** 2026-12-30  
**Scope:** Audit-only review of backend modules, HTTP APIs, services, security, OpenAPI, and background processing. No production code was modified. Existing routes were not replaced or removed.  
**Starting point:** [01-complete-repository-audit.md](./01-complete-repository-audit.md) and the frontend audits [07](./07-frontend-functionality-audit.md)–[10](./10-frontend-integration-gaps.md).

**Companion documents:**

- [12-api-contract-matrix.md](./12-api-contract-matrix.md)
- [13-service-layer-audit.md](./13-service-layer-audit.md)
- [14-security-findings.md](./14-security-findings.md)
- [15-background-processing-audit.md](./15-background-processing-audit.md)

---

## 0. Method and verification limits

| Check | Result |
|---|---|
| Source | `backend/src/routes`, controllers, services, middleware, jobs, `docs/openapi.ts`, SQL migrations |
| Endpoint inventory | **217** `/api/v1` operations from route modules, plus docs/OpenAPI mounts |
| Backend tests | `npm run test -w @equitylensai/backend` on 2026-12-30: **365 passed, 2 failed, 367 total** |
| Live API | Backend started on `localhost:4000`. Public reads and unauthenticated gates sampled. Ingest/write endpoints were **not** invoked. |
| Authenticated CRUD | **Not live-sampled.** No login session was created. Authz for private routes is source- and test-backed (`securityCrossUser.test.ts`, phase tests). |
| Secrets | No credential values are recorded in these documents. |

Failed tests this pass:

1. `apiContract.test.ts` — 11 Phase 5 portfolio routes are registered and undocumented in OpenAPI.
2. `migrationInventory.test.ts` — `dividend_events` has a public read policy but the inventory test did not find `ENABLE ROW LEVEL SECURITY` for that table.

Nothing in this audit is marked production-verified.

---

## 1. Executive summary

The Express API is broad and mostly implemented: auth, market data, canonical instruments, financials, screener, compare, watchlists, news, announcements, research, copilot, valuation, portfolios, alerts, notifications, calendar, and admin ingestion.

The backend is **not** operationally complete:

- `GET /api/v1/risk/company/NSE:RELIANCE/summary` returned **502 `PERSISTENCE_FAILED`** live.
- Quotes and NSE overview still report `freshness: "live"` and `isStale: false` after the cash session (`observedAt` 10:38 UTC, retrieved ~19:01 UTC).
- Announcements `lastRetrievedAt` was `2026-12-24` with `isStale: false`.
- Calendar events for December 2026 returned `[]`. `GET /calendar/events/ingest/:symbol` is **unauthenticated**.
- `/admin/*` requires login only. There is no `requireAdmin`.
- OpenAPI omits the entire calendar module and 11 portfolio intelligence routes. The drift test also **does not inventory calendar** because `routeInventory.ts` omits `calendarRoutes.ts`.
- Financial-data worker is **off by default**. Alert evaluation runs in-process on every API instance.
- Mutual funds have no NAV/data module. Canonical instrument search returned RELIANCE with `isin: null` while `/stocks/search` returned an ISIN.

Screener **backend** pagination works when `offset` is sent: live `offset=0` first symbol `ABB`, `offset=25` first symbol `COFORGE`, `total=143`. The frontend bug is that it never sends `offset`.

---

## 2. Module assessment

| Module | Status | Evidence |
|---|---|---|
| Authentication | Implemented, tested | Register/login/refresh/logout/session/forgot/reset. Auth endpoints extra rate-limited. JWT verified via Supabase user endpoint. |
| Authorization | Partial | `requireAuth` on private routers. No admin role. Service role bypasses RLS. |
| Market data | Usable with gaps | Live NSE overview and RELIANCE quote. Dual `/stocks` and `/instruments` paths. Freshness labels dishonest after hours. |
| Instrument management | Partial | Canonical list/quote live. Search ISIN null. `market_observations` freshness `missing` for RELIANCE. |
| Financial data / statements / metrics | Usable with gaps | Live RELIANCE analysis 200. Yahoo-only. Segments honestly unavailable. Cache-stats public. |
| Screener | Backend pagination OK | Live offset works. Public `POST /screener/run`. Saved screens auth-gated. |
| Comparison | Usable with gaps | Live TCS/INFY 200 with mixed-currency warnings. Peers for RELIANCE returned `[]`. |
| Watchlists / favorites | Implemented, tested | Auth required. Live unauth 401. Cross-user tests exist. |
| News | Usable with gaps | Live feed 200, total 648. `isStale` hardcoded false. Public summarize. |
| Announcements / corporate actions | Partial | Live announcements 200, total 697, last retrieved 24 Dec. CA items derived from announcements; amounts/dates often null. |
| AI research / copilot | Implemented, tested | Public/optional-auth research. Copilot sessions require auth. |
| Valuation | Partial | Live financial-inputs 200. Models require auth. |
| Risk | Broken live | Summary 502 persistence failure. Evaluate is public. |
| Portfolio / transactions | Implemented, tested | Auth required. Phase 5 routes exist. OpenAPI missing those routes. MF priced as equities. |
| Mutual funds | Missing as data module | Portfolio `instrumentKind` label only. No NAV provider or MF endpoints. |
| Alerts / notifications | Implemented, tested | CRUD auth-gated. `POST /alerts/evaluate` runs global evaluation. No email/push sender confirmed in this pass beyond prior audit. |
| Calendar | Partial | Events list public and empty live. Ingest public. Subscriptions 401 unauth. No reminder worker. Undocumented in OpenAPI. |
| Administration | Backend only, weak authz | Six admin routes, `requireAuth` only, no UI. |

---

## 3. Live API samples (2026-12-30, localhost:4000)

These are actual HTTP results from this pass. They are not a full endpoint matrix.

| Request | HTTP | Observation |
|---|---|---|
| `GET /api/v1/health` | 200 | `status: ok` |
| `GET /health` | 200 | Unversioned duplicate mount works |
| `GET /api/v1/health/ready` | 200 | `ready: true`, database ok |
| `GET /api/v1/metrics` and `GET /metrics` | 200 | Public operational metrics |
| `GET /api/v1/market/overview?market=nse` | 200 | NIFTY 50 25274.85, `source: angel`, `freshness: live`, `isStale: false` |
| `GET /api/v1/stocks/RELIANCE/quote?exchange=NSE` | 200 | price 1221, `freshness: live`, `isStale: false`, `observedAt: 2026-12-29T10:38:12.000Z` |
| `GET /api/v1/instruments?q=RELIANCE&exchange=NSE` | 200 | canonical id present, `isin: null` |
| `GET /api/v1/instruments/:id/quote` | 200 | Same price; `reconciliationStatus: VERIFIED` |
| `GET /api/v1/data/freshness/:id` | 200 | `live_quote: current`; `market_observations: missing`; `financial_statements: missing` |
| `GET /api/v1/financial/RELIANCE/analysis` | 200 | Annual statements returned |
| `GET /api/v1/financial/RELIANCE/segments` | 200 | `availability: unavailable` |
| `GET /api/v1/stocks/RELIANCE/shareholding` | 200 | `announcements_only` |
| `GET /api/v1/stocks/RELIANCE/corporate-actions` | 200 | dividend item with null amount/ex-date |
| `GET /api/v1/stocks/RELIANCE/history?interval=ONE_DAY` | 200 | `source: canonical_db`, 19 candles |
| `GET /api/v1/stocks/RELIANCE/history?interval=1d` | 400 | interval enum is `ONE_DAY`, not `1d` |
| `GET /api/v1/news?limit=1` | 200 | total 648, `isStale: false` |
| `GET /api/v1/announcements?limit=1` | 200 | total 697, `lastRetrievedAt: 2026-12-24...`, `isStale: false` |
| `GET /api/v1/calendar/events?from=2026-12-01&to=2026-12-31` | 200 | `events: []` |
| `GET /api/v1/risk/company/NSE:RELIANCE/summary` | **502** | `PERSISTENCE_FAILED` |
| `GET /api/v1/valuation/company/NSE:RELIANCE/financial-inputs` | 200 | revenue `10572190000000` INR |
| `POST /api/v1/screener/run` offset 0 / 25 | 200 | totals 143; page 2 starts at COFORGE |
| `POST /api/v1/compare` TCS+INFY | 200 | mixed currency warnings |
| `GET /api/v1/compare/peers/RELIANCE` | 200 | `peers: []` |
| Unauth `GET /users/me`, `/portfolios`, `/watchlists`, `/admin/ingestion/jobs`, `/alerts`, `/notifications`, `/calendar/subscriptions` | 401 | Gates work without a token |
| `GET /openapi.json` | 200 | 162 paths; **no calendar paths** |

Ingest endpoints were not called.

---

## 4. Cross-cutting API issues

### 4.1 Duplicate and overlapping contracts

| Capability | Paths | Gap |
|---|---|---|
| API root | `/api/v1/*` and unversioned `/*` | `app.ts` mounts `v1Router` twice |
| Market overview | `GET /market` and `GET /market/overview` | Same handler |
| Quote | `GET /stocks/:symbol` and `GET /stocks/:symbol/quote` | Same handler |
| Search | `GET /stocks/search` vs `GET /instruments` | Different stores; live ISIN mismatch |
| History | `/stocks/:symbol/history` vs `/instruments/:id/historical-prices` and `/observations` | Different tables: `market_daily_observations` vs `market_observations` |
| Screener run | `POST /screener/run` vs `POST /ai/screener` | Overlapping execution |
| Compare AI | `POST /compare/ai-analysis` vs `POST /ai/comparison-analysis` | Same handler, two contracts |
| Provider health | `GET /market/providers`, `GET /data/providers`, `GET /admin/providers/health` | Public vs admin split is incomplete |

Keep legacy routes. Add a migration plan before any removal.

### 4.2 Validation gaps

Zod is used on newer routers. Gaps:

- Calendar list/ingest/subscriptions/reminders: no Zod.
- Alerts create/update: Zod in controller, not route `validate()`.
- Notifications list/preferences: Zod in controller.
- Portfolio broker create: raw `req.body`.
- Watchlist reorder: manual array check, no Zod schema.
- Risk routes: manual companyId parse, no Zod.
- Financial routes: Zod in controller, not route middleware.

### 4.3 Pagination, sorting, filtering

| Area | Behavior |
|---|---|
| News / announcements | `page` + `limit` |
| Instruments list | `offset` + `limit` |
| Screener run | `offset` + `limit` supported and verified live |
| Screener runs history | `limit` only |
| Alerts | query schema in controller |
| Notifications | `limit`/`offset` in controller schema |
| Calendar | `limit` default 500, no page cursor |
| Portfolios / watchlists | full lists, no pagination |

### 4.4 Rate limiting

App-wide in-memory limiter plus auth limiter and AI limiter. Limits are per process, so multi-instance deployments do not share counters. AI limiter keys by IP, not user id.

### 4.5 Error handling

Standard envelope `{ success, data }` / `{ success: false, error }`. Persistence failures become `PERSISTENCE_FAILED` 502/503. Live risk summary used that path. History stale fallback does not always set `isStale`.

---

## 5. Highest-priority endpoint gaps

Each item: endpoint, problem, expected, actual, fix. Full matrix is in document 12.

### P0

1. **`GET /api/v1/risk/company/:companyId/summary`** (and sibling risk reads)  
   Expected: red-flag summary.  
   Actual live: 502 `PERSISTENCE_FAILED`.  
   Fix: repair `red_flags` persistence; keep the error envelope.

2. **`GET /api/v1/calendar/events/ingest/:symbol`**  
   Expected: admin/worker only.  
   Actual: public GET that writes events.  
   Fix: require admin; prefer POST; do not remove until clients migrate. Frontend empty state currently cites this path.

3. **`/api/v1/admin/*`**  
   Expected: admin role.  
   Actual: any authenticated user.  
   Fix: add `requireAdmin` without changing response shapes.

4. **Quote/overview/news/announcement freshness fields**  
   Expected: `isStale` and `freshness` reflect session and retrieval age.  
   Actual: live quote after hours; announcements 5 days old with `isStale: false`.  
   Fix: compute staleness in normalizers/services.

5. **Job claim RPC** `claim_next_ingestion_job`  
   Expected: reclaim stale `running` jobs after crash.  
   Actual: claim selects `status = 'pending'` only.  
   Fix: reclaim `running` rows whose `locked_at` is older than the lease.

### P1

6. **`POST /api/v1/alerts/evaluate`** — any user evaluates all tenants’ rules. Scope to caller or admin.  
7. **`POST /news/ingest`, `POST /stocks/ingest`, `POST /instruments/:id/ingest/historical-prices`** — any user can trigger ingestion.  
8. **OpenAPI** — document calendar and Phase 5 portfolio routes; add calendar to `routeInventory.ts`.  
9. **`DELETE /users/me`** — `deleteAllUserData` does not remove portfolios, alerts, research, copilot, valuation.  
10. **Dual instrument identity** — align ISIN/id between `/stocks/search` and `/instruments`.  
11. **Public expensive AI/screener/summarize/risk evaluate** — add auth or stricter quotas.  
12. **CORS** — `*.vercel.app` and `*.onrender.com` allowed with credentials.

---

## 6. Compatibility constraints

- Do not replace working `/stocks/*` routes until `/instruments/*` is the documented client default and a deprecation window exists.
- Do not remove `POST /ai/screener` or `POST /ai/comparison-analysis` without keeping aliases.
- Do not unmount the unversioned router until clients and health checks are confirmed on `/api/v1`.
- OpenAPI and `docs/openapi.json` should be updated together; the static copy currently matches the in-code spec, including the omissions.

---

## 7. Recommended fix order

1. Risk persistence; lock calendar ingest and admin; stop labeling stale data live.  
2. Repair job reclaim; enable worker only with documented env, not silent defaults.  
3. Document missing OpenAPI operations; extend contract inventory to calendar.  
4. Tighten ingest/evaluate authorization; complete account deletion.  
5. Unify instrument identity and history stores behind adapters, keeping legacy responses.  
6. Add mutual-fund NAV only when a provider exists; keep honest unavailability until then.
