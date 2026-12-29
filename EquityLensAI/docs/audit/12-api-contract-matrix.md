# EquityLensAI — API Contract Matrix

**Audit date:** 2026-12-29 (IST)  
**Canonical implementation:** Express routers under `backend/src/routes/`  
**Canonical docs:** `backend/src/docs/openapi.ts` served at `/openapi.json` and `/api/v1/openapi.json`  
**Envelope:** success `{ success: true, data }`; error `{ success: false, error }`  
**Rate limit default:** global in-memory 300/min per IP unless noted.  
**Live request sampling:** **UNVERIFIED**.

Legend — Auth: `public` | `optional` | `user` (Bearer) | `user≠admin` (authenticated but no role check).  
OpenAPI: `yes` | `no` | `partial` (path exists, schema thin).  
Validation: `zod` | `controller` | `ad hoc` | `none`.

Automated drift test this pass: **failed** on 11 Phase 5 portfolio operations. Calendar is omitted from `routeInventory.ts`, so calendar drift is **not** caught by that test; OpenAPI grep found **zero** `/api/v1/calendar` paths.

---

## 0. Platform

| Method | Path | Auth | Validation | Pagination | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|------------|---------|------------------------|
| GET | `/` and `/api` | public | none | n/a | no (non-v1) | Discovery only |
| GET | `/api/v1` and `/api/v1/` | public | none | n/a | partial | Listing omits calendar, instruments, data, admin, research completeness |
| GET | `/openapi.json`, `/api/v1/openapi.json` | public | none | n/a | n/a | Spec incomplete vs implementation |
| GET | `/docs`, `/reference` | public | none | n/a | n/a | Scalar UI; CSP allows unsafe-inline/eval |
| GET | `/api/v1/health` | public | none | n/a | yes | Rate-limit skip does not match `/api/v1/health` |
| GET | `/api/v1/health/ready` | public | none | n/a | yes | 503 when not ready |
| GET | `/api/v1/health/dependencies` | public | none | n/a | yes | Exposes dependency/scheduler detail — restrict |
| GET | `/api/v1/metrics` | public | none | n/a | yes | Operational metrics public — restrict |
| * | Unversioned copies of all v1 routes | same | same | same | no | Keep for compatibility; document as alias |

---

## 1. Authentication and users

| Method | Path | Auth | Validation | Extra limit | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|-------------|---------|------------------------|
| POST | `/api/v1/auth/register` | public | zod | auth 30/min | yes | Signup fetch has no `AbortSignal.timeout` |
| POST | `/api/v1/auth/login` | public | zod | auth 30/min | yes | Login fetch has no timeout |
| POST | `/api/v1/auth/refresh` | public | zod | auth 30/min | yes | — |
| POST | `/api/v1/auth/logout` | public (optional Bearer) | none | general | yes | Succeeds without token; consider requiring Bearer |
| GET | `/api/v1/auth/session` | user | none | general | yes | — |
| POST | `/api/v1/auth/forgot-password` | public | zod | auth 30/min | yes | Generic success message (good) |
| POST | `/api/v1/auth/reset-password` | recovery Bearer | zod | auth 30/min | yes | — |
| GET | `/api/v1/users/me` | user | none | general | yes | — |
| PATCH | `/api/v1/users/me` | user | zod | general | yes | — |
| DELETE | `/api/v1/users/me` | user | zod `confirm` | general | yes | — |
| GET | `/api/v1/users/me/preferences` | user | none | general | yes | — |
| PATCH | `/api/v1/users/me/preferences` | user | zod | general | yes | — |
| GET | `/api/v1/users/me/watchlist-news` | user | ad hoc query numbers | general | yes | Sequential per-symbol news fetch |

---

## 2. Market, stocks, instruments, data

| Method | Path | Auth | Validation | Pagination / filter | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|---------------------|---------|------------------------|
| GET | `/api/v1/market` | public | zod | `market` | yes | Duplicate of `/overview` — keep alias |
| GET | `/api/v1/market/overview` | public | zod | `market` | yes | Angel failure swallowed without log |
| GET | `/api/v1/market/providers` | public | none | n/a | yes | Overlaps `/data/providers` |
| GET | `/api/v1/market/benchmark-history` | public | ad hoc query | from/to | yes | Add Zod for dates |
| GET | `/api/v1/stocks/search` | public | zod | limit default 20 | yes | — |
| GET | `/api/v1/stocks/:symbol/quote` | public | zod | exchange | yes | Provider fallback + stale cache |
| GET | `/api/v1/stocks/:symbol` | public | zod | exchange | yes | Alias of `/quote` — keep |
| GET | `/api/v1/stocks/:symbol/history` | public | zod | interval, from, to | yes | Partial DB series accepted |
| GET | `/api/v1/stocks/:symbol/profile` | public | zod | exchange | yes | Yahoo |
| GET | `/api/v1/stocks/:symbol/performance` | public | zod | exchange | yes | — |
| GET | `/api/v1/stocks/:symbol/shareholding` | public | zod | exchange | yes | Silent empty on fetch fail |
| GET | `/api/v1/stocks/:symbol/corporate-actions` | public | zod | exchange | yes | DB or announcement fallback |
| GET | `/api/v1/stocks/:symbol/news` | public | zod | limit, page | yes | — |
| GET | `/api/v1/stocks/:symbol/announcements` | public | zod | category, dates, page | yes | — |
| GET | `/api/v1/stocks/:symbol/resolve` | public | zod | exchange | yes | — |
| POST | `/api/v1/stocks/ingest` | user≠admin | none | n/a | yes | Restrict to admin |
| GET | `/api/v1/stocks/ingest/status` | public | none | n/a | yes | Operational status public |
| GET | `/api/v1/instruments` | public | zod | limit, offset, q, exchange | yes | Preferred canonical list |
| GET | `/api/v1/instruments/:id` | public | zod UUID | exchange | yes | — |
| GET | `/api/v1/instruments/:id/quote` | public | zod | exchange | yes | Parallel to stocks quote |
| GET | `/api/v1/instruments/:id/historical-prices` | public | zod | interval, from, to, adjust | yes | — |
| GET | `/api/v1/instruments/:id/observations` | public | zod | same | yes | — |
| GET | `/api/v1/instruments/:id/financial-statements` | public | zod | exchange | yes | — |
| GET | `/api/v1/instruments/:id/metrics` | public | zod | exchange | yes | — |
| GET | `/api/v1/instruments/:id/news` | public | zod | limit, page | yes | — |
| GET | `/api/v1/instruments/:id/announcements` | public | zod | limit, page | yes | — |
| GET | `/api/v1/instruments/:id/shareholding` | public | zod | exchange | yes | — |
| GET | `/api/v1/instruments/:id/corporate-actions` | public | zod | exchange | yes | — |
| POST | `/api/v1/instruments/:id/ingest/historical-prices` | user≠admin | zod params | n/a | yes | Restrict to admin |
| GET | `/api/v1/data/providers` | public | none | n/a | yes | Overlaps market providers |
| GET | `/api/v1/data/freshness/:instrumentId` | public | zod | n/a | yes | — |

**Mutual funds:** no rows. No NAV contract.

---

## 3. Financial statements, metrics, health score

| Method | Path | Auth | Validation | Query | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|-------|---------|------------------------|
| GET | `/api/v1/financial/cache-stats` | public | none | n/a | yes | Restrict; operational |
| GET | `/api/v1/financial/:symbol/analysis` | public | controller zod | exchange, periods, period, scope | yes | Yahoo only; stale cache |
| GET | `/api/v1/financial/:symbol/statements` | public | controller | same | yes | — |
| GET | `/api/v1/financial/:symbol/health-score` | public | controller | same | yes | — |
| GET | `/api/v1/financial/:symbol/valuation-history` | public | controller | years | yes | — |
| GET | `/api/v1/financial/:symbol/segments` | public | controller | exchange | yes | — |

No route-level `validate()` middleware; controller schemas apply. Sorting of periods is server-defined.

---

## 4. Screener

| Method | Path | Auth | Validation | Pagination / sort | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|-------------------|---------|------------------------|
| GET | `/api/v1/screener/metrics` | public | none | n/a | yes | Differs from AI catalog |
| GET | `/api/v1/screener/templates` | public | none | n/a | yes | — |
| POST | `/api/v1/screener/run` | public | zod | limit/offset/sort in body | yes | AI rate limit; public cost |
| GET | `/api/v1/screener/saved` | user | none | none (full list) | yes | Add pagination if lists grow |
| POST | `/api/v1/screener/saved` | user | zod | n/a | yes | — |
| GET | `/api/v1/screener/saved/:screenId` | user | zod params | n/a | yes | Ownership in service |
| PATCH | `/api/v1/screener/saved/:screenId` | user | zod | n/a | yes | — |
| DELETE | `/api/v1/screener/saved/:screenId` | user | zod params | n/a | yes | — |
| POST | `/api/v1/screener/saved/:screenId/run` | user | zod | limit, offset | yes | — |
| POST | `/api/v1/screener/saved/:screenId/duplicate` | user | zod params | n/a | yes | — |
| GET | `/api/v1/screener/runs` | user | zod | limit default 50 | yes | — |
| GET | `/api/v1/screener/runs/:runId` | user | zod params | n/a | yes | — |
| GET | `/api/v1/ai/screener/metrics` | public | none | n/a | yes | Second catalog — document both |
| POST | `/api/v1/ai/screener/interpret` | public | zod + 8KB | n/a | yes | AI limit |
| POST | `/api/v1/ai/screener` | public | zod + 8KB | n/a | yes | Parallel execute path |

---

## 5. Comparison

| Method | Path | Auth | Validation | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|---------|------------------------|
| POST | `/api/v1/compare` | public | zod | yes | 2–5 symbols; partial company failures → `warnings` |
| GET | `/api/v1/compare/peers/:symbol` | public | zod query | yes | — |
| POST | `/api/v1/compare/benchmarks` | public | zod | yes | — |
| POST | `/api/v1/compare/history` | public | zod | yes | — |
| POST | `/api/v1/compare/ai-analysis` | public | zod | yes | Duplicate of `/ai/comparison-analysis`; AI limit |
| POST | `/api/v1/ai/comparison-analysis` | public | zod | yes | Keep alias |
| GET/POST | `/api/v1/compare/saved` | user | POST zod | yes | — |
| GET/PATCH/DELETE | `/api/v1/compare/saved/:id` | user | PATCH zod; params ad hoc | yes | Add UUID params schema |
| POST | `/api/v1/compare/saved/:id/duplicate` | user | none | yes | Add params schema |

---

## 6. Watchlists and favorites

| Method | Path | Auth | Validation | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|---------|------------------------|
| GET | `/api/v1/watchlists` | user | none | yes | No pagination |
| POST | `/api/v1/watchlists` | user | zod | yes | — |
| GET/PATCH/DELETE | `/api/v1/watchlists/:watchlistId` | user | params zod; PATCH body zod | yes | Isolation tested in memory |
| POST | `/api/v1/watchlists/:watchlistId/items` | user | zod | yes | — |
| DELETE | `/api/v1/watchlists/:watchlistId/items/:symbol` | user | zod + exchange query | yes | — |
| PATCH | `/api/v1/watchlists/:watchlistId/items/reorder` | user | params zod; body ad hoc `symbols[]` | yes | Add body Zod |
| GET | `/api/v1/favorites` | user | none | yes | — |
| POST | `/api/v1/favorites` | user | zod | yes | — |
| DELETE | `/api/v1/favorites/:symbol` | user | zod | yes | — |

---

## 7. News, announcements, corporate feed

| Method | Path | Auth | Validation | Pagination | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|------------|---------|------------------------|
| GET | `/api/v1/news` | public | zod | page, limit | yes | Empty page may trigger live RSS fetch |
| GET | `/api/v1/news/status` | public | none | n/a | yes | Ingest status public |
| POST | `/api/v1/news/ingest` | user≠admin | none | n/a | yes | Restrict; multi-instance not locked |
| GET | `/api/v1/news/:newsId` | public | zod | n/a | yes | Route after `/status` — OK |
| GET | `/api/v1/news/:newsId/summarize` | public | zod | n/a | yes | Gemini cost; add auth or AI limit |
| GET | `/api/v1/announcements` | public | zod | page, limit, filters | yes | — |
| GET | `/api/v1/announcements/:announcementId` | public | zod | n/a | yes | — |
| GET | `/api/v1/announcements/:announcementId/summarize` | public | zod | n/a | yes | Same as news summarize |

---

## 8. AI research, copilot, documents

| Method | Path | Auth | Validation | AI limit | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|----------|---------|------------------------|
| POST | `/api/v1/ai/research` | optional | zod + 8KB | yes | yes | Optional auth only here |
| GET/POST | `/api/v1/research` | user | POST zod | no | yes | Templates GET also requires auth |
| GET | `/api/v1/research/templates` | user | none | no | yes | — |
| GET/PATCH/DELETE | `/api/v1/research/:researchId` | user | PATCH zod | no | yes | — |
| notes/reports CRUD + generate/refresh/export | `/api/v1/research/:researchId/...` | user | mixed zod | generate uses AI path | yes | PDF/CSV export auth OK |
| GET/POST | `/api/v1/copilot/sessions` | user | query/body zod | no | yes | limit max 50 |
| GET/DELETE | `/api/v1/copilot/sessions/:id` | user | ad hoc id | no | yes | Ownership in repo |
| POST | `/api/v1/copilot/sessions/:id/messages` | user | zod | yes | yes | — |
| GET/POST | `/api/v1/copilot/documents` | user | upload: multer 10MB | no | yes | PDF magic-byte check in service |
| GET | `/api/v1/copilot/documents/:id` | user | ad hoc | no | yes | — |
| GET | `/api/v1/copilot/documents/:id/download` | user | ad hoc | no | yes | Raw PDF, not JSON envelope |
| POST | `/api/v1/copilot/documents/:id/ask` | user | zod | yes | yes | — |
| POST | `/api/v1/copilot/documents/:id/analyze` | user | none | yes | yes | — |
| POST | `/api/v1/copilot/analysis/quarterly` | user | zod | yes | yes | — |
| POST | `/api/v1/copilot/analysis/news` | user | zod | yes | yes | — |
| POST | `/api/v1/copilot/analysis/explain` | user | zod | yes | yes | — |
| POST | `/api/v1/copilot/analysis/bull-bear` | user | zod | **no** | yes | Add AI rate limit |
| POST | `/api/v1/copilot/analysis/peers` | user | zod | **no** | yes | Add AI rate limit |
| POST | `/api/v1/copilot/analysis/risk` | user | zod | **no** | yes | Add AI rate limit |

Discovery JSON in `routes/index.ts` omits copilot news/bull-bear/peers/risk and document routes; OpenAPI includes the analysis paths listed above.

---

## 9. Risk and valuation

| Method | Path | Auth | Validation | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|---------|------------------------|
| GET | `/api/v1/risk/company/:companyId` | public | ad hoc id parse | yes | companyId formats: `EXCHANGE:SYMBOL`, `SYMBOL.EXCHANGE`, symbol |
| GET | `/api/v1/risk/company/:companyId/history` | public | ad hoc | yes | No instrument existence check (unlike GET company) |
| GET | `/api/v1/risk/company/:companyId/summary` | public | ad hoc | yes | — |
| GET | `/api/v1/risk/flags/:flagId` | public | ad hoc | yes | Flag IDs are not user-scoped (market flags) |
| POST | `/api/v1/risk/company/:companyId/evaluate` | **public** | ad hoc | yes | Expensive; add auth + rate limit |
| GET | `/api/v1/valuation/company/:companyId/financial-inputs` | public | ad hoc | yes | Public fundamentals inputs |
| GET/POST | `/api/v1/valuation/models` | user | POST zod | yes | List unpaginated |
| GET/PATCH/DELETE | `/api/v1/valuation/models/:id` | user | PATCH zod | yes | — |
| POST | `/api/v1/valuation/models/:id/reproduce` | user | none | yes | — |
| POST | `/api/v1/valuation/models/:id/calculate` | user | **none** | yes | Validate assumptions |
| POST | `/api/v1/valuation/models/:id/scenarios` | user | none | yes | — |
| POST | `/api/v1/valuation/models/:id/sensitivity` | user | none | yes | — |
| POST | `/api/v1/valuation/models/:id/duplicate` | user | none | yes | — |
| GET | `/api/v1/valuation/company/:companyId/peers` | user | ad hoc query csv | yes | — |

---

## 10. Portfolio and transactions

All require `user` auth. Core CRUD is OpenAPI-documented. Phase 5 rows below are **implemented in Express** and **missing from OpenAPI** (confirmed by failing `apiContract.test.ts`).

| Method | Path | Validation | Pagination / filter | OpenAPI | Gaps / recommended fix |
|--------|------|------------|---------------------|---------|------------------------|
| GET | `/api/v1/portfolios` | none | none | yes | — |
| POST | `/api/v1/portfolios` | zod | n/a | yes | — |
| GET/PATCH/DELETE | `/api/v1/portfolios/:portfolioId` | PATCH zod | n/a | yes | Ownership via `user_id` |
| GET | `.../holdings` | none | n/a | yes | Live quotes; per-holding failure → unpriced |
| GET | `.../summary` | none | n/a | yes | — |
| GET | `.../allocation` | none | n/a | yes | Profile fetch failures → unclassified |
| GET | `.../performance` | ad hoc `range` | n/a | yes | Default `1M`; validate enum |
| GET | `.../performance/xirr` | none | n/a | **no** | Document; keep handler |
| GET | `.../performance/twr` | ad hoc `range` | n/a | **no** | Document; default `1Y` |
| GET | `.../risk` | none | n/a | **no** | Document |
| GET | `.../tax/capital-gains` | ad hoc `financialYear` | n/a | **no** | Document; tax rules memory-seeded |
| GET | `.../tax/lots` | none | n/a | **no** | Document; lots computed, `tax_lots` table unused on this path |
| GET | `.../dividends` | none | n/a | **no** | Document; receipts from ledger, `dividend_receipts` unused |
| GET | `.../holdings/consolidated` | none | n/a | **no** | Document |
| GET | `.../import/reconciliation` | none | n/a | **no** | Document |
| GET | `.../brokers` | none | n/a | **no** | Document; **response may be snake_case DB rows** |
| POST | `.../brokers` | **none** | n/a | **no** | Add Zod; map errors to 400 |
| DELETE | `.../brokers/:brokerId` | none | n/a | **no** | Document |
| GET | `.../transactions` | ad hoc | limit, offset, symbol, type | yes | Validate query |
| POST | `.../transactions` | zod | n/a | yes | Supports `instrumentKind` incl. mutual_fund |
| GET | `.../transactions/export` | none | n/a | yes | CSV |
| GET/PATCH/DELETE | `.../transactions/:transactionId` | PATCH zod | n/a | yes | — |
| POST | `.../import/preview` | zod | n/a | yes | Batch stored in **memory** (`saveImportBatch`) |
| POST | `.../import/confirm` | zod | n/a | yes | Depends on in-memory batch id — **breaks across instances/restarts** |

---

## 11. Calendar

None of these appear in OpenAPI. Inventory helper does not scan this router.

| Method | Path | Auth | Validation | Filter / pagination | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|---------------------|---------|------------------------|
| GET | `/api/v1/calendar/events` | public | none | from, to, symbol, exchange, eventType, symbols, limit | **no** | Add Zod; document |
| GET | `/api/v1/calendar/events/ingest/:symbol` | **public** | none | exchange default NSE | **no** | Require auth/admin; document |
| GET | `/api/v1/calendar/subscriptions` | user | none | n/a | **no** | Document; DB read exists |
| POST | `/api/v1/calendar/subscriptions` | user | **none** | n/a | **no** | Validate; **persist to DB** (currently memory-only write) |
| GET | `/api/v1/calendar/reminders` | user | none | n/a | **no** | Document; **memory-only read** |
| POST | `/api/v1/calendar/reminders` | user | **none** | n/a | **no** | Validate; **persist to DB** |

---

## 12. Alerts and notifications

| Method | Path | Auth | Validation | Pagination | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|------------|---------|------------------------|
| GET | `/api/v1/alerts/supported-types` | public | none | n/a | yes | — |
| GET | `/api/v1/alerts` | user | controller zod | limit, offset | yes | Filters: type, enabled, symbol |
| POST | `/api/v1/alerts` | user | controller zod | n/a | yes | — |
| POST | `/api/v1/alerts/preview` | user | controller zod | n/a | yes | — |
| POST | `/api/v1/alerts/evaluate` | user≠admin | none | n/a | yes | Runs global evaluation — restrict |
| GET | `/api/v1/alerts/scheduler-status` | user | none | n/a | yes | Process-local status |
| GET/PATCH/DELETE | `/api/v1/alerts/:alertId` | user | PATCH controller | n/a | yes | Static routes registered first — OK |
| POST | `/api/v1/alerts/:alertId/enable` | user | none | n/a | yes | — |
| POST | `/api/v1/alerts/:alertId/disable` | user | none | n/a | yes | — |
| GET | `/api/v1/alerts/:alertId/events` | user | ad hoc limit | limit default 50 max 100 | yes | — |
| GET | `/api/v1/notifications` | user | controller zod | limit, offset | yes | unreadOnly, category |
| GET | `/api/v1/notifications/unread-count` | user | none | n/a | yes | — |
| PATCH | `/api/v1/notifications/read-all` | user | none | n/a | yes | — |
| GET/PATCH | `/api/v1/notifications/preferences` | user | PATCH controller | n/a | yes | Email fields stored; **no sender** |
| PATCH | `/api/v1/notifications/:notificationId/read` | user | none | n/a | yes | — |
| DELETE | `/api/v1/notifications/:notificationId` | user | none | n/a | yes | — |

---

## 13. Administration

OpenAPI marks BearerAuth. Implementation: `adminRouter.use(requireAuth)` only. No admin role.

| Method | Path | Auth | Validation | Pagination | OpenAPI | Gaps / recommended fix |
|--------|------|------|------------|------------|---------|------------------------|
| GET | `/api/v1/admin/ingestion/jobs` | user≠admin | ad hoc limit | limit default 50 max 200 | yes | Require admin; Zod limit |
| GET | `/api/v1/admin/ingestion/jobs/:id` | user≠admin | none | n/a | yes | Require admin |
| POST | `/api/v1/admin/ingestion/jobs/stock-master` | user≠admin | none | n/a | yes | Require admin; 202 |
| POST | `/api/v1/admin/ingestion/jobs/eod-batch` | user≠admin | ad hoc body numbers | n/a | yes | Require admin; Zod daysBack/batchSize |
| GET | `/api/v1/admin/data-quality` | user≠admin | ad hoc limit | max 500 | yes | Require admin |
| GET | `/api/v1/admin/providers/health` | user≠admin | none | n/a | yes | Require admin |

---

## 14. Inconsistent contracts (same product, different shapes)

| Topic | Observation | Recommended fix |
|-------|-------------|-----------------|
| Company identity | Risk/valuation: `companyId` string; copilot: `symbol`+`exchange`; stocks: path symbol | Keep; publish a mapping note; do not break clients |
| Quote identity | `/stocks/:symbol` vs `/instruments/:uuid` | Keep both; document UUID lookup via search |
| Screener catalogs | Two metrics endpoints | Document field differences |
| Provider lists | `/market/providers` vs `/data/providers` | Document; optional future alias |
| Broker JSON | Core portfolio maps camelCase; phase 5 list returns raw PostgREST | Map to `BrokerAccount` |
| Calendar writes | Auth required but body unchecked | Align with other user writes (Zod + 400) |
| Document download | Binary PDF vs JSON envelope | Document as exception |
| Error details | Zod flatten vs AppError details | Keep codes stable |

---

## 15. External provider dependencies by endpoint family

| Family | Providers | Failure behavior |
|--------|-----------|------------------|
| NSE quotes | Angel One then Yahoo then stale cache | 502 if no cache |
| US quotes / history | Yahoo; history may use DB observations | Stale or 502 |
| Financials | Yahoo `quoteSummary` / time series | Stale cache or throw |
| News | Google RSS, NSE/BSE announcement fetch | Empty list + warn |
| AI | Gemini | 503/provider errors if disabled or key missing |
| Auth / DB | Supabase Auth + PostgREST | 401 / 503 `DATABASE_NOT_CONFIGURED` |
| Email | Resend configured in env only | Not invoked |

---

## 16. OpenAPI vs implementation summary

| Check | Result this pass |
|-------|------------------|
| Every inventoried `/api/v1` route documented | **Fail** — 11 Phase 5 portfolio operations |
| Obsolete documented operations | Pass |
| Static `docs/openapi.json` matches in-code spec | Pass |
| Private prefixes have BearerAuth | Pass (calendar not in prefix list) |
| Calendar documented | **No** |
| Admin documented as admin-only | **No** — Bearer only, matching weak implementation |
| Unversioned aliases documented | No (narrative previously noted) |

**Recommended documentation fix (no API break):** extend OpenAPI and `routeInventory.ts`; regenerate `docs/openapi.json`; add calendar and admin security notes; leave runtime routes unchanged until authz hardening.
