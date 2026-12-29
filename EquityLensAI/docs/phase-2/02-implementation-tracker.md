# Phase 2 — Financial Data Intelligence: Implementation Tracker

**Date:** 2026-12-28  
**Stage:** 1 complete (repository audit + plan). **No implementation code** until stakeholder sign-off on [01-repository-audit.md](./01-repository-audit.md) §16 (Prisma vs SQL ADR).  
**Status legend:** `NOT_STARTED` · `IN_PROGRESS` · `BLOCKED` · `COMPLETED` · `VERIFIED`

---

## Executive summary

| Area | Already in repo | Net-new per spec |
|---|---|---|
| Canonical instruments (exchange-scoped) | `market_instruments`, Angel scrip ingest | Cross-exchange `Instrument` + `InstrumentListing` |
| Market OHLCV | `market_daily_observations`, provider fetch + upsert | `MarketObservation` + provenance + multi-timeframe |
| Providers | Angel, Yahoo (market); Yahoo (financial); NSE/BSE/Google (news) | Registry, capability matrix, health service |
| Jobs | In-process alert + manual news ingest | Durable queue, schedules, distributed locks |
| APIs | `/api/v1/stocks/*`, `/api/v1/financial/*`, `/api/v1/market/*` | `/api/v1/instruments/*` (+ admin/freshness) |
| Tests | 335 backend Vitest tests (2026-12-29) | Financial-data jobs + stale-data; AC checklist pending |

**Critical path:** Stage 2 schema (WS1) → provider facade (WS2) → ingest pipelines (WS3) → quality/provenance (WS5) → jobs (WS6) → APIs (WS9) → frontend freshness (WS10).

---

## Architecture decision record (pending sign-off)

| ID | Decision | Recommendation |
|---|---|---|
| **ADR-001** | ORM: Prisma vs existing PostgREST | **Extend `supabase/migrations/`** + typed repositories in TypeScript. Do **not** introduce Prisma without explicit product approval (breaks established stack, duplicates 10 migrations). |
| **ADR-002** | Module path: `server/src/modules/financial-data` | Implement under **`backend/src/modules/financial-data/`**, migrating logic from `market/`, `financial/`, and shared news providers incrementally. |
| **ADR-003** | Job runtime | Phase 2a: **PostgreSQL-backed job table** + `FOR UPDATE SKIP LOCKED` claiming (fits multi-instance, no Redis dependency). Phase 2b: optional Redis/BullMQ if `REDIS_URL` adopted. |
| **ADR-004** | API compatibility | Add `/api/v1/instruments/*` as canonical routes; keep `/api/v1/stocks/*` as aliases during deprecation window. |

---

## Stage gate checklist

| Stage | Description | Exit criteria | Status |
|---|---|---|---|
| **1** | Audit + plan | This tracker + audit §16 | **VERIFIED** (tests 322/322 on 2026-12-28) |
| **2** | Database foundation | Migrations apply cleanly; entity map in [02-database-architecture.md](./02-database-architecture.md) | `COMPLETED` (prod applied + backfill) |
| **3** | Provider architecture | Registry + adapters per [03-provider-architecture.md](./03-provider-architecture.md) | `COMPLETED` (module adapters + `provider.factory.ts`; legacy `market/` still primary for some paths) |
| **4** | Ingestion services | 10 ingestion services + incremental/backfill | `COMPLETED` (handlers wired; shareholding intentionally absent) |
| **5** | Normalization + quality | Normalizers + quality engine + reconciliation policy doc | `IN_PROGRESS` (reconciliation scaffold not in hot path) |
| **6** | Background processing | Durable jobs + retry + locks | `COMPLETED` (worker + scheduler + EOD batch; apply RPC migration in prod) |
| **7** | Corporate actions + adjustments | Raw vs adjusted prices + calculation versions | `IN_PROGRESS` (sync job + read API; adjusted price pipeline scaffold) |
| **8** | Freshness + monitoring | Freshness API + provider health | `COMPLETED` (staleness policies + PG-backed datasets) |
| **9** | Backend APIs | Spec endpoints + admin | `COMPLETED` (shareholding 503 explicit; admin EOD batch added) |
| **10** | Frontend integration | Freshness/missing/provider states on stock screens | `IN_PROGRESS` (`useCanonicalInstrument`; quotes still legacy) |
| **11** | Testing + sign-off | AC-001–AC-018 verified | `IN_PROGRESS` (335 backend Vitest tests; AC matrix not formalized) |

---

## Workstream 1 — Canonical financial data model

| Task ID | Description | Status | Reuse / migration notes | Files (planned) | Tests |
|---|---|---|---|---|---|
| **WS1-01** | `instruments` canonical table (id, isin, name, companyName, type, sector/industry FKs, status) | `NOT_STARTED` | Evolve from `market_instruments`; backfill script | `supabase/migrations/2026*_financial_data_instruments.sql` | DB: ISIN uniqueness |
| **WS1-02** | `instrument_listings` (exchange, tradingSymbol, series, validity) | `NOT_STARTED` | Replace implicit `(exchange,symbol)` on master | same migration | NSE/BSE same ISIN → one instrument |
| **WS1-03** | `data_providers` registry | `NOT_STARTED` | Seed angel, yahoo, nse_announcements, etc. | migration + seed SQL | Registry read API |
| **WS1-04** | `market_observations` (multi-timeframe, provider FK, quality) | `NOT_STARTED` | Migrate/alias `market_daily_observations` | migration + data backfill plan | Duplicate natural key |
| **WS1-05** | `financial_statements` + `financial_metrics` | `NOT_STARTED` | Today: Yahoo in-memory + `financial_screener_metrics` JSON | migration | Period/consolidation constraints |
| **WS1-06** | `corporate_actions` | `NOT_STARTED` | Partial: announcements table, not split/bonus ledger | migration | Action type enum |
| **WS1-07** | `data_source_records` provenance | `NOT_STARTED` | New; wire all ingest paths | migration | Every observation links |
| **WS1-08** | `data_quality_checks` | `NOT_STARTED` | Extend `quality_flag` pattern | migration | Traceable severity |
| **WS1-09** | `ingestion_jobs` durable history | `NOT_STARTED` | Extend `news_ingestion_runs` pattern | migration | Persistent history |
| **WS1-10** | `calculation_versions` | **COMPLETED** | Exists in `20261028200000_*.sql` | — | `phase15PersistenceAudit.test.ts` |
| **WS1-11** | RLS + service_role policies for new tables | `NOT_STARTED` | Follow market_instruments public-read pattern | migration | `rlsInventory.test.ts` extend |

---

## Workstream 2 — Provider adapter architecture

| Task ID | Description | Status | Reuse | Files (planned) |
|---|---|---|---|---|
| **WS2-01** | `provider.interface.ts` capability-based API | `NOT_STARTED` | Extract from `MarketProvider`, `FinancialProvider`, `news/providers/types` | `backend/src/modules/financial-data/providers/` |
| **WS2-02** | `provider.registry.ts` + factory | `NOT_STARTED` | `news/providers/registry.ts` pattern | same |
| **WS2-03** | Angel adapter (quotes, history, scrip master) | **COMPLETED** (relocate) | `market/providers/angel/` | Refactor into module |
| **WS2-04** | Yahoo adapter (quotes, history, financials) | **COMPLETED** (relocate) | `market/providers/yahoo/`, `yahooFinancialProvider` | Refactor |
| **WS2-05** | NSE/BSE announcement adapters | **COMPLETED** (relocate) | `news/providers/nse*`, `bse*` | Refactor |
| **WS2-06** | Broker adapter stub (capability flags only) | `NOT_STARTED` | `unimplementedProvider.ts` | Document T&C limits |
| **WS2-07** | `provider-health.service.ts` | `PARTIAL` | `healthService` news status | Unified health |
| **WS2-08** | Document provider limitations (no mock data) | `NOT_STARTED` | `docs/phase-2/03-provider-architecture.md` | — |

---

## Workstream 3 — Data ingestion services

| Task ID | Service | Status | Existing equivalent |
|---|---|---|---|
| **WS3-01** | stock-master | **COMPLETED** (enhance) | `market/instruments/ingestion.ts` |
| **WS3-02** | symbol-mapping | `PARTIAL` | ISIN in scrip master; no listing history |
| **WS3-03** | quote | **COMPLETED** | `marketService.getQuote` |
| **WS3-04** | historical-price | **COMPLETED** (enhance) | `getHistoricalPrices` + `observationRepository` |
| **WS3-05** | financial-statement | **PARTIAL** | `financialService` Yahoo-only, limited durability |
| **WS3-06** | shareholding | `NOT_STARTED` | No provider integrated |
| **WS3-07** | announcement | **COMPLETED** | News ingest pipeline |
| **WS3-08** | corporate-action | `NOT_STARTED` | Announcements ≠ structured actions |
| **WS3-09** | news | **COMPLETED** | `news/jobs/ingestionJob.ts` |
| **WS3-10** | sector-classification | `PARTIAL` | Sector on instrument; no GICS sync job |

Each new service must implement the 12-step execution sequence from the Phase 2 spec (validate → fetch → normalize → resolve instrument → quality → persist → provenance → job history → freshness).

---

## Workstream 4 — Normalization

| Task ID | Component | Status | Reuse |
|---|---|---|---|
| **WS4-01** | instrument-normalizer | `PARTIAL` | `normalizeAngelScrips` |
| **WS4-02** | market-normalizer | **COMPLETED** | Angel/Yahoo normalizers |
| **WS4-03** | financial-normalizer | `PARTIAL` | `financialService` mapping |
| **WS4-04** | metric-mapper | `PARTIAL` | Screener JSON keys |
| **WS4-05** | currency/timestamp/unit normalizers | `PARTIAL` | `portfolio/currencyService`, market types |

---

## Workstream 5 — Data quality engine

| Task ID | Component | Status | Reuse |
|---|---|---|---|
| **WS5-01** | data-quality.service orchestrator | `NOT_STARTED` | `dataQuality.test.ts` patterns |
| **WS5-02** | duplicate-detection | `PARTIAL` | DB unique constraints + news hash |
| **WS5-03** | market-observation-validator | `PARTIAL` | OHLC checks in SQL + tests |
| **WS5-04** | provider-reconciliation | `NOT_STARTED` | — |
| **WS5-05** | stale-data.service | `PARTIAL` | `DataFreshness` on quotes |
| **WS5-06** | Quality status enum (VERIFIED…CONFLICTED) | `PARTIAL` | `quality_flag` 3-value subset |

---

## Workstream 6 — Background job processing

| Task ID | Component | Status | Notes |
|---|---|---|---|
| **WS6-01** | Durable `ingestion_jobs` queue table | `NOT_STARTED` | See ADR-003 |
| **WS6-02** | job-producer / worker / scheduler | `NOT_STARTED` | Replace doc-only EOD schedule |
| **WS6-03** | job-lock (distributed) | `NOT_STARTED` | Today: `isIngesting`, `isEvaluating` in-memory |
| **WS6-04** | Retry + exponential backoff | `NOT_STARTED` | — |
| **WS6-05** | Wire `ALERT_SCHEDULER_*` + news schedule from env | `NOT_STARTED` | `.env.example` exists; `server.ts` ignores |
| **WS6-06** | EOD observation batch job | `NOT_STARTED` | Documented 18:30 IST, not in `server.ts` |
| **WS6-07** | Graceful shutdown for workers | `PARTIAL` | HTTP + DB shutdown hooks exist |

---

## Workstream 7 — Corporate action integrity

| Task ID | Description | Status |
|---|---|---|
| **WS7-01** | `corporate_actions` + adjustment factors | `NOT_STARTED` |
| **WS7-02** | Raw vs adjusted observation stores | `PARTIAL` (`adjustment_status` column only) |
| **WS7-03** | Validate provider-adjusted history vs internal | `NOT_STARTED` |

---

## Workstream 8 — Data freshness and monitoring

| Task ID | Description | Status |
|---|---|---|
| **WS8-01** | Centralized freshness service | `NOT_STARTED` |
| **WS8-02** | Dataset-specific staleness policies | `NOT_STARTED` |
| **WS8-03** | `GET /api/v1/data/freshness/:instrumentId` | `NOT_STARTED` |
| **WS8-04** | Provider health aggregation | `PARTIAL` (`GET /api/v1/market/providers`, news status) |

---

## Workstream 9 — Backend APIs

| Spec endpoint | Current route | Status |
|---|---|---|
| `GET /api/v1/instruments` | `GET /api/v1/stocks/search` (different contract) | `NOT_STARTED` |
| `GET /api/v1/instruments/:id` | `GET /api/v1/stocks/:symbol` | `NOT_STARTED` (id vs symbol) |
| `GET .../observations` | via `.../history` | `PARTIAL` |
| `GET .../historical-prices` | `GET /api/v1/stocks/:symbol/history` | **COMPLETED** (alias) |
| `GET .../financial-statements` | `GET /api/v1/financial/:symbol/statements` | **COMPLETED** (relocate) |
| `GET .../metrics` | analysis + screener metrics | `PARTIAL` |
| `GET .../shareholding` | — | `NOT_STARTED` |
| `GET .../corporate-actions` | — | `NOT_STARTED` |
| `GET .../announcements` | `GET /api/v1/stocks/:symbol/announcements` | **COMPLETED** |
| `GET .../news` | `GET /api/v1/stocks/:symbol/news` | **COMPLETED** |
| `GET /api/v1/data/freshness/:instrumentId` | — | `NOT_STARTED` |
| `GET /api/v1/data/providers` | `GET /api/v1/market/providers` | **COMPLETED** (extend) |
| Admin ingestion / data-quality | partial news ingest status | `NOT_STARTED` |

---

## Workstream 10 — Frontend integration

| Task ID | Screen / behavior | Status |
|---|---|---|
| **WS10-01** | Stock overview freshness + source | `PARTIAL` (some provenance in API) |
| **WS10-02** | Missing / stale / provider-unavailable UI | `PARTIAL` |
| **WS10-03** | Financial statements freshness | `NOT_STARTED` |
| **WS10-04** | Automated frontend tests | `NOT_STARTED` (0 tests today) |

---

## Workstream 11 — Testing (spec §14)

| Layer | Current | Target |
|---|---|---|
| Database / canonical identity | `instrumentRepository.test.ts`, `phase15` | WS1 migration tests |
| Provider adapters | Mocked in route tests | Per-adapter unit suite in module |
| Ingestion idempotency | `phase15`, `phase8` news | All WS3 services |
| Data quality | `dataQuality.test.ts` (2 tests) | Expand per WS5 |
| Background jobs | Minimal | WS6 integration + multi-instance |
| Frontend | None | WS10 |

---

## Acceptance criteria (spec §16 — AC-001–AC-018)

| ID | Criterion | Status | Evidence / unblock |
|---|---|---|---|
| **AC-001** | No duplicate canonical instrument across NSE/BSE for same security | `NOT_STARTED` | WS1-01/02 + ISIN resolution tests |
| **AC-002** | Every financial observation has complete source provenance | `NOT_STARTED` | WS1-07 + ingest wiring |
| **AC-003** | Provider adapters independent of research modules | `PARTIAL` | Research uses market/financial services today; enforce import boundaries in WS2 |
| **AC-004** | Failed provider calls never fabricate records | **VERIFIED** | `fxCurrency.test.ts`, financial null rules, market errors |
| **AC-005** | Financial data normalized consistently | `PARTIAL` | WS4 + screener metrics |
| **AC-006** | Duplicate ingestion idempotent | **VERIFIED** | PG `ON CONFLICT`, `phase15`, news hash |
| **AC-007** | Data quality issues identified and traceable | `NOT_STARTED` | WS5 + `data_quality_checks` |
| **AC-008** | Freshness available to frontend | **VERIFIED** | See [11-acceptance-criteria-verification.md](./11-acceptance-criteria-verification.md) |
| **AC-009** | Corporate actions correctly represented | **PARTIAL** | Sync job + list API |
| **AC-010** | Historical price adjustments reproducible | **PARTIAL** | `adjustCorporateActions=true` + tests |
| **AC-011** | Background jobs survive backend restarts | **VERIFIED** | `ingestion_jobs` + worker |
| **AC-012** | Retry and exponential backoff | **VERIFIED** | `scheduled_for` migration `20261229120000` |
| **AC-013** | No concurrent duplicate scheduled jobs across instances | `NOT_STARTED` | WS6-03 |
| **AC-014** | Job execution history persistent | `PARTIAL` | `news_ingestion_runs` only |
| **AC-015** | Provider health and failures monitored | `PARTIAL` | Health + news status |
| **AC-016** | Existing frontend remains operational | **VERIFIED** | Manual + no breaking changes in Stage 1 |
| **AC-017** | Auth and watchlists operational | **VERIFIED** | Auth test suites; RLS migration **unapplied** on prod — **BLOCKED** for direct Supabase client |
| **AC-018** | All critical automated tests pass | **VERIFIED** | 339/339 backend (2026-12-29) |

---

## Blockers (external)

| Blocker | Impact | Mitigation |
|---|---|---|
| Staging DB + migration apply (P1) | Cannot verify WS1 on clean DB | DATA-INF-001: disposable Postgres pipeline |
| `20261225100000_rls_ownership_hardening.sql` unapplied | JWT direct access risk | Apply after staging proof |
| Angel session / TOTP in CI | Live quote ACs | Manual market-hours checklist |
| Shareholding / structured BSE financial API access | WS3-06, WS3-05 depth | Document unavailable; no mock |
| Redis optional tier | WS6 scale | ADR-003 PG jobs first |

---

## Documentation deliverables

| Doc | Stage 1 status |
|---|---|
| [01-repository-audit.md](./01-repository-audit.md) | **Complete** (updated §16) |
| [02-database-architecture.md](./02-database-architecture.md) | **Complete** (target schema) |
| [03-provider-architecture.md](./03-provider-architecture.md) | **Complete** (inventory) |
| 04–12 | Outlined; fill on stage completion |

---

## Change log

| Date | Change |
|---|---|
| 2026-12-28 | Replaced stabilization-centric DATA-001 tracker with Financial Data Intelligence workstreams (this file). |
| 2026-12-28 | Prior tracker revision preserved in git history (stabilization tasks). |