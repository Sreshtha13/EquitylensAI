# EquityLensAI — Service Layer Audit

**Date:** 2026-12-30  
**Companion:** [11-backend-api-audit.md](./11-backend-api-audit.md)

This document audits business logic, transformation, providers, cache, retry, timeout, transactions, errors, logging, and validation. Live notes are from localhost:4000 on 2026-12-30 unless marked source-only.

---

## 1. Cross-cutting patterns

| Concern | Actual |
|---|---|
| Layering | Routes → controllers → services → repositories/providers. Some Phase 4/5 routers call services inline. |
| Persistence | Supabase PostgREST with service role (`backend/src/db/postgrest.ts`). Test memory store when `NODE_ENV=test`. |
| Timeout | PostgREST 10s abort. News providers 8–10s. Gemini client has retry/timeout. |
| Cache | In-process `MemoryCache`. Redis flag never operational (`cacheManager.ts`). |
| Transactions | No multi-statement DB transactions. Multi-row writes are sequential PostgREST calls. |
| Errors | `AppError` + `PERSISTENCE_FAILED` on non-OK PostgREST. |
| Logging | Pino with redaction of secrets. Persistence errors log resource + status, not payloads. |
| Validation | Zod on most newer inputs; several Phase 5 controllers parse ad hoc. |

---

## 2. Market data and instruments

**Files:** `marketService.ts`, Angel/Yahoo providers, `instrumentDataService.ts`, `canonicalInstrumentRepository.ts`, `observationRepository.ts`, `canonicalMarketObservationRepository.ts`

| Topic | Finding | Priority | Fix |
|---|---|---|---|
| Provider selection | NSE quotes/history: Angel then Yahoo then stale cache | — | Keep |
| Fallback | In-flight coalescing present | — | Keep |
| Quote transform | Angel normalizer sets `freshness: 'live'`, `isStale: false` always | P0 | Derive from `observedAt` and session |
| Live quote | RELIANCE 1221, `observedAt` 10:38 UTC, retrieved ~19:01 UTC, still live | P0 | Same |
| Overview | Live `freshness: live`, `isStale: false` even though service can set Yahoo `delayed` for US path; NSE path overwrites stale false | P0 | Use computed freshness |
| History stale | On provider failure, cached history can return without `isStale` | P2 | Mirror quote stale behavior |
| Dual EOD stores | `/stocks/history` reads `market_daily_observations`; instruments read `market_observations` | P1 | Adapter + backfill; keep both APIs |
| Live history | `/stocks/RELIANCE/history?interval=ONE_DAY` returned `canonical_db`, 19 candles | — | Stores not empty for this symbol on legacy path |
| Live freshness API | `market_observations: missing` for canonical RELIANCE id | P1 | Freshness looks at canonical table; legacy history used the other table |
| Search | `/stocks/search` in-memory master vs `/instruments` DB. Live ISIN present vs null | P1 | Canonical backfill |
| Quote reconciliation | Instrument quote adds `reconciliationStatus: VERIFIED`; legacy quote does not | P2 | Document; optionally add to legacy |
| Cache keys | Quotes use ad-hoc keys; `CacheManager.quoteKey` unused | P3 | Unify keys |
| Async EOD upsert | History fetch may upsert observations and swallow errors | P2 | Log and metric failures |

Honest unavailability live: overview breadth/FII notes; no fabricated institutional numbers.

---

## 3. Financial statements, metrics, corporate actions

**Files:** `financialService.ts`, `yahooFinancialProvider.ts`, `segmentFinancialsService.ts`, `shareholdingService.ts`, `corporateActionService.ts`

| Topic | Finding | Priority | Fix |
|---|---|---|---|
| Provider | Yahoo only; stale cache on failure | P2 | Add provider later; keep Yahoo |
| Live analysis | RELIANCE annual analysis 200 | — | — |
| Stale | Analysis uses retrievedAt > 24h; TTM block hardcodes `isStale: false` | P2 | Use same age rule |
| Segments | Always unavailable; live confirmed | — | Keep honest |
| Shareholding | Announcements only; live confirmed | — | Keep honest |
| Corporate actions | Live RELIANCE dividend from announcements; amount and ex-date null | P1 | Parse only when source fields exist; never invent |
| Validation | Controller Zod, not route middleware | P3 | Optional move to route |
| Cache stats | Public | P2 | Restrict |

Canonical freshness reported `financial_statements: missing` while `/financial/.../analysis` succeeded from Yahoo. The freshness service measures ingest tables, not the on-demand Yahoo cache. Document that split.

---

## 4. Screener and compare

**Files:** `ai/screener/*`, `comparisonService.ts`, `historicalCompareService.ts`

| Topic | Finding | Priority | Fix |
|---|---|---|---|
| Screener execute | RPC `screen_financial_companies`; maps DB errors to `SCREENER_DATA_UNAVAILABLE` | — | Keep |
| Pagination | Service honors offset/limit. Live page 2 worked | — | Frontend must send offset |
| Filter contract | Field name is `field`. `metric` is rejected 400 | — | Document |
| Compare | Parallel quote/profile/analysis; mixed FX warnings live | — | Keep warnings |
| Peers | Live RELIANCE peers `[]` | P2 | Broaden peer universe or explain empty |
| Saved artifacts | `PERSISTENCE_FAILED` if write returns no row | — | Keep |

---

## 5. News and announcements

**Files:** `newsService.ts`, `ingestionJob.ts`

| Topic | Finding | Priority | Fix |
|---|---|---|---|
| Fallback | Empty DB → Google RSS / NSE fetch → persist | — | Keep |
| Freshness | `isStale: false` hardcoded on feed freshness objects | P0 | Age-based flag |
| Live news | total 648, lastRetrievedAt 2026-12-29T14:56Z, isStale false | P1 | 4h age may be acceptable; flag must still be computed |
| Live announcements | total 697, lastRetrievedAt 2026-12-24, isStale false | P0 | Mark stale |
| Ingest | HTTP path calls `ingestionManager` synchronously | P1 | Enqueue job; keep response contract with 202 option later |
| Timeout | Provider abort signals present | — | Keep |

---

## 6. Risk, valuation, AI

**Files:** `risk/service.ts`, `risk/repository.ts`, `valuation/service.ts`, `ai/copilot/*`, `researchService.ts`

| Topic | Finding | Priority | Fix |
|---|---|---|---|
| Risk read | `listCompany` throws PostgREST errors except `DATABASE_NOT_CONFIGURED` | P0 | Live summary 502 |
| Risk evaluate | If list empty, GET summary calls `evaluate` which persists | P0 | Read path should not 502 the whole summary |
| Risk persist | Sequential upsert, no transaction | P2 | Wrap or compensate |
| Copilot risk | Retrieval catches risk errors and degrades | — | API summary should similarly degrade only after logging, once persistence is fixed |
| Valuation inputs | Live RELIANCE inputs 200, raw currency units | — | Formatting is a client concern; API units should stay raw and documented |
| Valuation models | User-scoped repository; cross-user 404 tested | — | Keep |
| Research | Evidence assembly from quote/financials; PDF/CSV tested | — | Keep |
| Gemini | Retries/timeouts in client | — | Keep |
| Public AI | `/ai/research` optional auth | P1 | Quota |

---

## 7. Portfolio, transactions, mutual funds

**Files:** `portfolioService.ts`, `portfolioValuationService.ts`, `twrEngine.ts`, `xirrEngine.ts`, `indianCapitalGainsService.ts`

| Topic | Finding | Priority | Fix |
|---|---|---|---|
| Ledger | BUY/SELL, short-sell rejection tested | — | Keep |
| Pricing | `marketService.getQuote` for all holdings | P1 | MF NAV provider missing |
| instrumentKind | Allocation can bucket `mutual_fund` | P2 | Label only until NAV exists |
| FX | `currencyService` computes `isStale` | — | Keep |
| Intelligence | XIRR/TWR/tax/dividends/brokers implemented | — | Document OpenAPI |
| Transactions | No DB transaction around cash + position updates | P2 | Use RPC/transaction for ledger writes |
| Broker create | No Zod | P2 | Schema |

---

## 8. Watchlists, alerts, notifications, calendar

| Area | Finding | Priority | Fix |
|---|---|---|---|
| Watchlists | Per-item quote failures isolated; user_id filters | — | Keep |
| Alerts | Skip trigger on stale quotes | — | Depends on honest `isStale` |
| Alert evaluate | `getAllEnabledRules()` no user filter | P1 | Scope or admin |
| Notifications | Thin repository wrapper | — | Keep |
| Calendar ingest | Merges CA + announcements; sequential upserts | P1 | Auth + job |
| Reminders | Persist only; no sender | P1 | Worker or disable create |

---

## 9. Admin and financial-data module

Admin controller enqueues jobs and reads provider health. Authorization is the gap, not the enqueue API shape.

Job handlers exist for historical backfill, stock master, news, announcements, financial statements, quotes, symbol mapping, sector classification, corporate actions, EOD batch. Several types have no scheduler producer.

---

## 10. Error propagation and logging

| Path | Behavior |
|---|---|
| PostgREST non-OK | `PERSISTENCE_FAILED`, 502 or 503, retryable true |
| Live risk | Client sees generic persistence message; logs have resource/status |
| Market provider miss | Fallback then structured market errors |
| Screener DB miss | `SCREENER_DATA_UNAVAILABLE` rather than persistence code |
| Validation | 400 `VALIDATION_ERROR` with field details |

Inconsistent error codes between screener and other persistence paths should be documented; do not change codes without a client migration.

---

## 11. Service-layer completeness

Working live reads: health, overview, search, quote, canonical quote, financial analysis, segments, news, announcements, screener, compare, valuation inputs, shareholding, corporate actions, history.

Broken live read: risk summary.

Missing service: mutual-fund NAV, reminder delivery, email/push send (schema/preferences exist).

Recommended order: risk persistence and freshness → calendar ingest path → dual-store adapters → MF NAV when a provider exists.
