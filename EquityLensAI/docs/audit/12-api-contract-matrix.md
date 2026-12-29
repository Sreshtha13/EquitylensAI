# EquityLensAI — API Contract Matrix

**Date:** 2026-12-30  
**Base:** `/api/v1` (also mounted unversioned at `/`)  
**Envelope:** success `{ success: true, data }` · error `{ success: false, error: { code, message, requestId } }`  
**Companion:** [11-backend-api-audit.md](./11-backend-api-audit.md)

Legend:

- **Auth:** `public` · `optional` · `user` (`requireAuth`) · `admin-missing` (login only)
- **Val:** `route` Zod middleware · `ctrl` Zod in controller · `manual` · `none`
- **Live:** sampled this pass, or `source` / `test` only
- **Gap:** `OK` if the contract is coherent; otherwise the defect

OpenAPI column: `yes` documented in `backend/src/docs/openapi.ts` · `no` missing.

Rate limit: all routes pass `generalApiLimiter`. Extra limiters noted.

---

## System

| Method | Path | Auth | Val | Pag/filter | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|---|
| GET | `/` `/api` `/api/v1` | public | none | n/a | partial | 200 `/` via tests | `/api/v1` index omits calendar, instruments, admin, data, copilot completeness | Expand discovery list; keep existing keys |
| GET | `/health` `/api/v1/health` | public | none | n/a | yes | 200 | Liveness only | Keep; do not treat as readiness |
| GET | `/health/ready` | public | none | n/a | yes | 200 ready | News worker status not tied to last success | Bind checks to real workers |
| GET | `/health/dependencies` | public | none | n/a | yes | 200 | Describes RLS even though API uses service role | Align description with actual DB access |
| GET | `/metrics` `/api/v1/metrics` | public | none | n/a | yes | 200 | Public telemetry | Restrict or redact in production |
| GET | `/openapi.json` `/api/v1/openapi.json` | public | none | n/a | n/a | 200, 162 paths | Calendar absent; 11 portfolio routes absent | Document missing operations |

---

## Auth

| Method | Path | Auth | Val | Extra RL | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|---|
| POST | `/auth/register` | public | route | auth | yes | test | Non-prod admin-create fallback | Gate fallback behind explicit dev flag |
| POST | `/auth/login` | public | route | auth | yes | test | OK | — |
| POST | `/auth/refresh` | public | route | auth | yes | test | OK | — |
| POST | `/auth/logout` | public | none | — | yes | test | Token optional | Keep; document |
| GET | `/auth/session` | user | none | — | yes | source | OK | — |
| POST | `/auth/forgot-password` | public | route | auth | yes | test | OK uniform response | — |
| POST | `/auth/reset-password` | public | route | auth | yes | test | Upstream message may leak | Map to generic error |

---

## Users

| Method | Path | Auth | Val | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|
| GET | `/users/me` | user | none | yes | 401 unauth | OK | — |
| PATCH | `/users/me` | user | route | yes | test | OK | — |
| DELETE | `/users/me` | user | route | yes | source | Deletes watchlists/favorites/profile only | Delete or cascade all user-owned tables |
| GET | `/users/me/watchlist-news` | user | none | yes | test | OK | — |
| GET | `/users/me/preferences` | user | none | yes | test | OK | — |
| PATCH | `/users/me/preferences` | user | route | yes | test | OK | — |

---

## Market and stocks (legacy)

| Method | Path | Auth | Val | Pag/filter | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|---|
| GET | `/market` | public | route | `market` | yes | source | Duplicate of `/overview` | Keep alias |
| GET | `/market/overview` | public | route | `market` | yes | 200, `isStale: false`, `freshness: live` | Freshness dishonest after hours; breadth/FII honest unavailable | Compute session staleness |
| GET | `/market/providers` | public | none | n/a | yes | 200 | Overlaps `/data/providers` | Document both; keep |
| GET | `/market/benchmark-history` | public | none | query | yes | source | No Zod on route | Add query schema |
| GET | `/stocks/search` | public | route | `q` | yes | 200 RELIANCE with ISIN | Diverges from `/instruments` | Adapter to canonical search |
| GET | `/stocks/:symbol/quote` | public | route | exchange | yes | 200, live/isStale false after hours | Freshness | Fix normalizer |
| GET | `/stocks/:symbol` | public | route | exchange | yes as `{ticker}` | source | Duplicate quote; OpenAPI param name `{ticker}` vs `{symbol}` | Keep; align param names in docs |
| GET | `/stocks/:symbol/profile` | public | route | exchange | yes | test | OK | — |
| GET | `/stocks/:symbol/performance` | public | route | exchange | yes | test | OK | — |
| GET | `/stocks/:symbol/history` | public | route | interval/from/to | yes | 200 `ONE_DAY`; 400 for `1d` | Reads `market_daily_observations`; no `isStale` on payload | Document enum; add stale flag |
| GET | `/stocks/:symbol/shareholding` | public | route | exchange | yes | 200 announcements_only | No structured % | Keep honest payload |
| GET | `/stocks/:symbol/corporate-actions` | public | route | exchange | yes | 200, null amount/exDate | Announcement-derived, incomplete fields | Keep; do not fabricate amounts |
| GET | `/stocks/:symbol/news` | public | route | page/limit | yes | test | OK | — |
| GET | `/stocks/:symbol/announcements` | public | route | page/limit | yes | test | OK | — |
| GET | `/stocks/:symbol/resolve` | public | route | exchange | yes | source | OK | — |
| POST | `/stocks/ingest` | user | none | n/a | yes | not called | Any user can ingest | Require admin |
| GET | `/stocks/ingest/status` | public | none | n/a | yes | 200 | Public ops status | Auth or admin |

`GET /stocks/ingest` would be captured by `/:symbol` if called; ingest is POST so this is GET-only confusion.

---

## Canonical instruments and data

| Method | Path | Auth | Val | Pag/filter | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|---|
| GET | `/instruments` | public | route | q/offset/limit/exchange | yes | 200, `isin: null` | Identity incomplete vs legacy search | Backfill ISIN |
| GET | `/instruments/:id` | public | route | exchange | yes | source | OK | — |
| GET | `/instruments/:id/quote` | public | route | exchange | yes | 200 VERIFIED | Same live/stale bug as legacy quote | Shared freshness |
| GET | `/instruments/:id/historical-prices` | public | route | from/to | yes | 200 candles | Different store than `/stocks/history` | Document; converge stores |
| GET | `/instruments/:id/observations` | public | route | from/to | yes | 200 | Overlaps historical-prices | Document difference |
| GET | `/instruments/:id/financial-statements` | public | route | exchange | yes | source | Freshness API said statements missing while `/financial` analysis succeeded | Align freshness with Yahoo cache vs DB ingest |
| GET | `/instruments/:id/metrics` | public | route | exchange | yes | source | Merges analysis + DB metrics | Document sources |
| GET | `/instruments/:id/news` | public | route | limit | yes | source | Duplicate of stock news | Keep adapter |
| GET | `/instruments/:id/announcements` | public | route | limit | yes | source | Duplicate | Keep adapter |
| GET | `/instruments/:id/shareholding` | public | route | exchange | yes | test | Honest unavailable/% missing | — |
| GET | `/instruments/:id/corporate-actions` | public | route | exchange | yes | source | Same incomplete CA fields | — |
| POST | `/instruments/:id/ingest/historical-prices` | user | route | n/a | yes | not called | Any user enqueue; worker default off | Admin + worker enabled |
| GET | `/data/providers` | public | none | n/a | yes | source | Public provider list | OK for public subset |
| GET | `/data/freshness/:instrumentId` | public | route | n/a | yes | 200, observations/financials missing | Useful; contradicts live financial analysis source | Clarify cache vs ingested DB |

---

## Financials

| Method | Path | Auth | Val | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|
| GET | `/financial/cache-stats` | public | none | yes | 200 | Public cache internals | Admin or remove from public docs as ops |
| GET | `/financial/:symbol/analysis` | public | ctrl | yes | 200 | Yahoo-only; TTM `isStale` hardcoded false | Second provider later; fix TTM stale |
| GET | `/financial/:symbol/statements` | public | ctrl | yes | test | OK | — |
| GET | `/financial/:symbol/health-score` | public | ctrl | yes | test | OK | — |
| GET | `/financial/:symbol/valuation-history` | public | ctrl | yes | source | OK | — |
| GET | `/financial/:symbol/segments` | public | ctrl | yes | 200 unavailable | Honest | Keep |

No dedicated financial-metrics REST resource beyond analysis/ratios inside these payloads and `/instruments/:id/metrics`.

---

## Screener

| Method | Path | Auth | Val | Pag/sort | Extra RL | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|---|---|
| GET | `/screener/metrics` | public | none | n/a | — | yes | 200 | OK | — |
| GET | `/screener/templates` | public | none | n/a | — | yes | source | OK | — |
| POST | `/screener/run` | public | route | offset/limit/sort | AI | yes | 200; offset 0→ABB, 25→COFORGE, total 143 | Public expensive scan; frontend omits offset | Keep contract; fix client; consider auth/quota |
| GET | `/screener/saved` | user | none | list | — | yes | 401 unauth | OK | — |
| POST | `/screener/saved` | user | route | n/a | — | yes | test | OK | — |
| GET | `/screener/saved/:screenId` | user | route | n/a | — | yes | test | OK | — |
| PATCH | `/screener/saved/:screenId` | user | route | n/a | — | yes | test | OK | — |
| DELETE | `/screener/saved/:screenId` | user | route | n/a | — | yes | test | OK | — |
| POST | `/screener/saved/:screenId/run` | user | route | offset/limit | — | yes | source | OK | — |
| POST | `/screener/saved/:screenId/duplicate` | user | route | n/a | — | yes | source | OK | — |
| GET | `/screener/runs` | user | route | limit only | — | yes | source | No offset | Add offset if history grows |
| GET | `/screener/runs/:runId` | user | route | n/a | — | yes | source | OK | — |
| GET | `/ai/screener/metrics` | public | none | n/a | — | yes | source | Duplicate catalog | Keep alias |
| POST | `/ai/screener/interpret` | public | route | n/a | AI | yes | test | Public AI cost | Quota/auth |
| POST | `/ai/screener` | public | route | offset/limit | AI | yes | source | Overlaps `/screener/run` | Keep alias |

Filter objects use `field`, not `metric`. Live 400 confirmed that mismatch.

---

## Compare

| Method | Path | Auth | Val | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|
| POST | `/compare` | public | route | yes | 200 TCS/INFY mixed FX warnings | Honest warnings; INFY listing INR vs USD statements | Keep; optional FX conversion later |
| GET | `/compare/peers/:symbol` | public | route | yes | 200 `peers: []` | Empty peer set | Improve universe or document empty |
| POST | `/compare/benchmarks` | public | route | yes | source | OK | — |
| POST | `/compare/history` | public | route | yes | source | Interval enum `1M`… not `ONE_DAY` | Document; keep |
| POST | `/compare/ai-analysis` | public | route | yes | source | Duplicate of `/ai/comparison-analysis` | Keep both |
| POST | `/ai/comparison-analysis` | public | route | yes | source | Duplicate | Keep alias |
| GET/POST | `/compare/saved` | user | route on POST | yes | 401 unauth | OK | — |
| GET/PATCH/DELETE | `/compare/saved/:id` | user | partial | yes | source | GET/DELETE no Zod params | Add UUID params |
| POST | `/compare/saved/:id/duplicate` | user | none | yes | source | OK | — |

---

## Watchlists and favorites

| Method | Path | Auth | Val | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|
| GET/POST | `/watchlists` | user | POST route | yes | 401 unauth | No pagination | Add later if needed |
| GET/PATCH/DELETE | `/watchlists/:watchlistId` | user | route params | yes | test | OK isolation tests | — |
| POST | `/watchlists/:watchlistId/items` | user | route | yes | test | OK | — |
| DELETE | `/watchlists/:watchlistId/items/:symbol` | user | route | yes | test | OK | — |
| PATCH | `/watchlists/:watchlistId/items/reorder` | user | params only | yes | source | Body not Zod | Add schema |
| GET/POST | `/favorites` | user | POST route | yes | test | OK | — |
| DELETE | `/favorites/:symbol` | user | route | yes | test | OK | — |

---

## News and announcements

| Method | Path | Auth | Val | Pag/filter | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|---|
| GET | `/news` | public | route | category/page/limit | yes | 200 total 648 | `isStale: false` hardcoded | Compute from `lastRetrievedAt` |
| GET | `/news/status` | public | none | n/a | yes | 200 idle, lastRunAt null | Public ops; idle after restart | Persist last run; restrict if needed |
| POST | `/news/ingest` | user | none | n/a | yes | not called | Any user; sync ingest; bypasses queue | Admin |
| GET | `/news/:newsId` | public | route | n/a | yes | source | OK | — |
| GET | `/news/:newsId/summarize` | public | route | n/a | yes | source | Public AI | Auth/quota |
| GET | `/announcements` | public | route | category/exchange/page/limit | yes | 200 total 697, retrieved 24 Dec, `isStale: false` | Stale feed marked fresh | Compute staleness; schedule ingest |
| GET | `/announcements/:announcementId` | public | route | n/a | yes | source | OK | — |
| GET | `/announcements/:announcementId/summarize` | public | route | n/a | yes | source | Public AI | Auth/quota |

---

## Calendar

| Method | Path | Auth | Val | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|
| GET | `/calendar/events` | public | none | **no** | 200 `events: []` | Empty; no Zod; undocumented; omitted from contract inventory | Add Zod + OpenAPI; ingest via worker |
| GET | `/calendar/events/ingest/:symbol` | **public** | none | **no** | not called | Unauthenticated write | Admin POST; keep GET alias during migration |
| GET | `/calendar/subscriptions` | user | none | **no** | 401 unauth | Undocumented; no Zod | Document + validate |
| POST | `/calendar/subscriptions` | user | none | **no** | source | Raw body | Zod |
| GET | `/calendar/reminders` | user | none | **no** | source | Undocumented | Document |
| POST | `/calendar/reminders` | user | none | **no** | source | Stores `delivered: false`; no worker | Add dispatcher or stop accepting |

---

## AI research and copilot

| Method | Path | Auth | Val | Extra RL | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|---|
| POST | `/ai/research` | optional | route | AI | yes | test | Public/optional AI | Quota |
| GET/POST | `/copilot/sessions` | user | route | — | yes | 401 implied | OK | — |
| GET/DELETE | `/copilot/sessions/:id` | user | none | — | yes | source | OK isolation in service | — |
| POST | `/copilot/sessions/:id/messages` | user | route | AI | yes | source | OK | — |
| GET/POST | `/copilot/documents` | user | multer on POST | — | yes | source | POST has no Zod metadata schema | Validate title/type |
| GET | `/copilot/documents/:id` | user | none | — | yes | source | OK | — |
| GET | `/copilot/documents/:id/download` | user | none | — | yes | source | OK | — |
| POST | `/copilot/documents/:id/ask` | user | inline | AI | yes | source | OK | — |
| POST | `/copilot/documents/:id/analyze` | user | none | AI | yes | source | OK | — |
| POST | `/copilot/analysis/quarterly` | user | route | AI | yes | source | OK | — |
| POST | `/copilot/analysis/news` | user | route | AI | yes | source | OK | — |
| POST | `/copilot/analysis/explain` | user | route | AI | yes | source | OK | — |
| POST | `/copilot/analysis/bull-bear` | user | route | — | yes | source | No AI rate limit | Add limiter |
| POST | `/copilot/analysis/peers` | user | route | — | yes | source | No AI rate limit | Add limiter |
| POST | `/copilot/analysis/risk` | user | route | — | yes | source | Depends on risk persistence | Fix risk first |

---

## Research workbench

All require `user`. OpenAPI: yes. Live: unauth not sampled this pass; phase 13 tests passed.

| Method | Path | Val | Gap | Recommended fix |
|---|---|---|---|---|
| GET | `/research/templates` | none | OK | — |
| GET/POST | `/research` | POST route | List has no pagination | Add later |
| GET/PATCH/DELETE | `/research/:researchId` | PATCH route | OK | — |
| GET/POST | `/research/:researchId/notes` | POST route | Notes not filtered by report at API if client asks all | Optional `reportId` query |
| PATCH/DELETE | `/research/:researchId/notes/:noteId` | PATCH route | OK | — |
| GET/POST | `/research/:researchId/reports` | POST route | OK | — |
| GET/PATCH/DELETE | `/research/:researchId/reports/:reportId` | PATCH route | OK | — |
| POST | `.../generate-section` | route | OK | — |
| POST | `.../refresh` | route | OK | — |
| GET | `.../versions` | none | OK | — |
| GET | `.../export/pdf` `.../export/csv` | none | OK | — |

There is no `/research/fundamentals/:symbol`. Quick lookup uses `/financial/:symbol/analysis`.

---

## Risk and valuation

| Method | Path | Auth | Val | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|
| GET | `/risk/company/:companyId` | public | manual | yes | source | Persistence can 502 | Fix DB path |
| GET | `/risk/company/:companyId/history` | public | manual | yes | source | Same | Same |
| GET | `/risk/company/:companyId/summary` | public | manual | yes | **502 PERSISTENCE_FAILED** | Broken live | Fix `red_flags` read/write |
| GET | `/risk/flags/:flagId` | public | manual | yes | source | Public flag read | OK if flags are non-PII |
| POST | `/risk/company/:companyId/evaluate` | public | manual | yes | not called | Public write/compute | Auth or admin |
| GET | `/valuation/company/:companyId/financial-inputs` | public | none | yes | 200 raw INR numbers | No Zod companyId | Add parse schema |
| GET | `/valuation/company/:companyId/peers` | user | none | yes | source | OK | — |
| GET/POST | `/valuation/models` | user | POST route | yes | 401 implied | OK | — |
| GET/PATCH/DELETE | `/valuation/models/:id` | user | PATCH inline | yes | test cross-user 404 | OK | — |
| POST | `/valuation/models/:id/reproduce` `calculate` `scenarios` `sensitivity` `duplicate` | user | none | yes | source | OK | — |

---

## Portfolios and transactions

All `user`. Live unauth `/portfolios` 401. Core CRUD covered by `phase10Portfolio.test.ts`. Phase 5 intelligence tests passed at unit level.

| Method | Path | Val | OpenAPI | Gap | Recommended fix |
|---|---|---|---|---|---|
| GET/POST | `/portfolios` | POST route | yes | OK | — |
| GET/PATCH/DELETE | `/portfolios/:portfolioId` | PATCH route | yes | OK | — |
| GET | `.../holdings` `summary` `allocation` `performance` | none | yes | Range query not always Zod | Add query schema |
| GET | `.../performance/xirr` `.../twr` | none | **no** | Undocumented; drift test fail | Add OpenAPI |
| GET | `.../risk` | none | **no** | Undocumented | Add OpenAPI |
| GET | `.../tax/capital-gains` `.../tax/lots` | none | **no** | Undocumented | Add OpenAPI |
| GET | `.../dividends` | none | **no** | Undocumented; `dividend_events` RLS inventory fail | Add OpenAPI; enable RLS |
| GET | `.../holdings/consolidated` | none | **no** | Undocumented | Add OpenAPI |
| GET | `.../import/reconciliation` | none | **no** | Undocumented | Add OpenAPI |
| GET/POST | `.../brokers` | **none on POST** | **no** | Undocumented; raw body | Zod + OpenAPI |
| DELETE | `.../brokers/:brokerId` | none | **no** | Undocumented | OpenAPI |
| GET/POST | `.../transactions` | POST route | yes | OK | — |
| GET | `.../transactions/export` | none | yes | OK | — |
| GET/PATCH/DELETE | `.../transactions/:transactionId` | PATCH route | yes | OK | — |
| POST | `.../import/preview` `confirm` | route | yes | OK | — |

Mutual funds: no `/mutual-funds` routes. Holdings may carry `instrumentKind: mutual_fund` but quotes use equity `marketService.getQuote`.

---

## Alerts and notifications

| Method | Path | Auth | Val | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|
| GET | `/alerts/supported-types` | public | none | yes | source | OK | — |
| GET/POST | `/alerts` | user | ctrl | yes | 401 unauth | Route lacks validate() | Optional; controller parses |
| POST | `/alerts/preview` | user | ctrl | yes | test | OK | — |
| POST | `/alerts/evaluate` | user | none | yes | not called | Evaluates **all** users’ rules | Admin or self-only |
| GET | `/alerts/scheduler-status` | user | none | yes | source | Any user sees scheduler internals | Admin |
| GET/PATCH/DELETE | `/alerts/:alertId` | user | ctrl | yes | test | OK isolation | — |
| POST | `/alerts/:alertId/enable` `disable` | user | none | yes | test | OK | — |
| GET | `/alerts/:alertId/events` | user | manual limit | yes | source | OK | — |
| GET | `/notifications` | user | ctrl | yes | 401 unauth | OK | — |
| GET | `/notifications/unread-count` | user | none | yes | source | OK | — |
| PATCH | `/notifications/read-all` | user | none | yes | source | OK | — |
| GET/PATCH | `/notifications/preferences` | user | ctrl on PATCH | yes | source | OK | — |
| PATCH | `/notifications/:notificationId/read` | user | none | yes | source | OK | — |
| DELETE | `/notifications/:notificationId` | user | none | yes | source | OK | — |

---

## Admin

| Method | Path | Auth | Val | OpenAPI | Live | Gap | Recommended fix |
|---|---|---|---|---|---|---|---|
| GET | `/admin/ingestion/jobs` | admin-missing | none | yes | 401 unauth | Any logged-in user | `requireAdmin` |
| GET | `/admin/ingestion/jobs/:id` | admin-missing | none | yes | source | Registered **before** static POST paths; GET `stock-master` would be treated as `:id` | Register static paths first |
| POST | `/admin/ingestion/jobs/stock-master` | admin-missing | none | yes | not called | Any user; worker may be off | Admin + worker |
| POST | `/admin/ingestion/jobs/eod-batch` | admin-missing | none | yes | not called | Same | Same |
| GET | `/admin/data-quality` | admin-missing | none | yes | source | Any user | Admin |
| GET | `/admin/providers/health` | admin-missing | none | yes | source | Any user | Admin |

OpenAPI marks these BearerAuth, which matches implementation and **understates** the missing admin role.

---

## Docs UI

| Method | Path | Auth | Gap |
|---|---|---|---|
| GET | `/docs` `/api/v1/docs` `/reference` | public | Scalar UI; tested |

---

## Contract drift summary

| Source | Finding |
|---|---|
| `apiContract.test.ts` 2026-12-30 | Fails: 11 portfolio Phase 5 operations undocumented |
| Manual OpenAPI grep + live `/openapi.json` | Zero `/calendar` paths |
| `routeInventory.ts` | Omits `calendarRoutes.ts`, so drift tests cannot see calendar |
| `docs/openapi.json` | Matches in-code spec (test passed), including omissions |
| Duplicate mounts | Unversioned routes work live (`GET /health`, `GET /metrics`) |

**Endpoint count:** 217 v1 operations inventoried from route files. OpenAPI live path count 162 (paths, not operations).

Authenticated mutating contracts were not re-executed live in this pass; prior and current Vitest suites cover many of them. Those results are test evidence, not production verification.
