# Phase 2 — Stage 1: Repository Audit & Architecture Assessment

**Date:** 2026-12-28  
**Branch (observed):** `phase_2_part-1_stabilization`  
**Scope:** Read-only inspection of backend, frontend, shared contracts, Supabase SQL migrations, providers, cache, jobs, APIs, and tests. No application code, schema, or configuration was modified during this stage.  
**Auditor:** Cursor Agent (automated + source review)

---

## 0. Phase 2 task catalog note

Work breakdown and acceptance gates (`WS1-01` … `WS11`, **AC-001**–**AC-018** per the Financial Data Intelligence spec) live in [02-implementation-tracker.md](./02-implementation-tracker.md), cross-referenced with:

- P1 audit blockers (`docs/audit/P1_*.md`, `docs/audit/P0_REMEDIATION_TRACKER.md`)
- `docs/data-persistence-policy.md`, `docs/market-data.md`, `docs/redis-cache-inventory.md`, `docs/background-jobs-and-ingestion.md`
- Live source under `backend/src/`, `frontend/`, `packages/shared/`, `supabase/migrations/`

If an external Phase 2 spec exists, reconcile row-by-row with the tracker before Stage 2 implementation.

**Prisma:** There is **no** Prisma schema or `@prisma/client` in the application stack. Persistence is **Supabase PostgreSQL via PostgREST** (`backend/src/db/postgrest.ts`) and versioned SQL in `supabase/migrations/`. A legacy `_prisma_migrations` table may exist on deployed databases from early bootstrapping only.

**Phase 2 program (this engagement):** Establishes a **centralized financial data intelligence foundation** (canonical instruments, provider adapters, ingestion, normalization, quality, durable jobs, freshness APIs). The spec references Prisma and `server/src/modules/financial-data/`; this audit records **actual** layout (`backend/src`, SQL migrations) and recommends **ADR-001–004** in [02-implementation-tracker.md](./02-implementation-tracker.md) instead of introducing a parallel ORM.

---

## 1. Executive summary

EquityLensAI is a mature TypeScript monorepo (Next.js 15 + Express API + `@equitylensai/shared`) with broad product surface: market data, financial analysis, AI research, screener, comparison, watchlists, news, alerts, portfolios, and research workbench. **Phase 2 (product README sense)** market-data infrastructure is largely **already implemented** (Angel One + Yahoo, provenance fields, instrument master, OHLCV APIs).

**Phase 2 (this program)** focuses on **closing the gap between documented target architecture (PostgreSQL canonical truth, optional Redis, distributed jobs, verified migrations/RLS)** and what is deployed and proven today.

| Dimension | Assessment |
|---|---|
| **Automated quality (local)** | `npm run lint` PASS, `npm run typecheck` PASS, backend **322/322** tests PASS (38 files, ~74s on 2026-12-28) |
| **Frontend tests** | None (no test script / no test files) |
| **Database ORM** | PostgREST wrappers, not Prisma |
| **Redis** | Not in dependencies; `CacheManager` is memory-only with `redisOperational: false` stub |
| **Migrations** | 10 SQL files in repo; **`20261225100000_rls_ownership_hardening.sql` authored, not applied** on production-linked DB per P1 reports |
| **Live verification** | P1 blockers remain for staging migration apply, JWT RLS matrix, authenticated E2E persistence, backup restore |

---

## 2. Repository topology

```text
EquityLensAI/
├── frontend/              Next.js 15 App Router (30 route pages)
├── backend/               Express /api/v1, domain modules, Vitest
├── packages/shared/       Shared Zod/domain contracts
├── supabase/migrations/   Canonical schema (10 × .sql)
├── docs/                  Architecture, ops, phase reports, audit/
├── .github/workflows/     CI (lint, typecheck, backend tests, build)
├── docker-compose.yml, render.yaml, Dockerfiles
└── package.json           npm workspaces (Node >=22)
```

**Request flow:** Browser → Next.js → `frontend/services/api/client.ts` → Express middleware chain → route modules → services → repositories / market providers → PostgREST or external HTTP → normalized API envelope.

---

## 3. What is already implemented and working

### 3.1 Market data (README “Phase 2”)

| Capability | Location | Status |
|---|---|---|
| Instrument search & resolution | `backend/src/market/instruments/repository.ts`, `stocksRoutes` | **Working** — in-memory index + disk `backend/data/instruments-cache.json`; optional PG sync |
| Live/delayed quotes | `backend/src/market/marketService.ts`, Angel/Yahoo providers | **Working** — NSE Angel-first, Yahoo fallback; provenance on `NormalizedQuote` |
| Historical OHLCV | `marketService.getHistoricalPrices`, providers | **Working** — DB read-through for `ONE_DAY` when rows exist; async upsert after provider fetch |
| Market overview & provider status | `marketRoutes`, `marketController` | **Working** |
| Instrument ingestion CLI/API | `scripts/ingest-instruments.ts`, `POST /api/v1/stocks/ingest` | **Working** |
| Memory cache + stampede coalescing | `market/cache/memoryCache.ts`, `marketService` in-flight maps | **Working** |
| Shared contracts | `packages/shared/src/domain.ts` | **Working** — Phase 2 market types documented |

**Evidence:** `backend/tests/marketRoutes.test.ts`, `instrumentRepository.test.ts`, `instrumentIngestion.test.ts`, `memoryCache.test.ts`, `dataQuality.test.ts`, `normalizers.test.ts`.

### 3.2 Canonical PostgreSQL market tables

| Table | Migration | Code |
|---|---|---|
| `market_instruments` | `20261028200000_canonical_instruments_and_history.sql` | `InstrumentRepository.syncToDatabase` / `syncFromDatabase` |
| `market_daily_observations` | same | `observationRepository` upsert + `getDailySeries` |
| `calculation_versions` | same | `CALCULATION_VERSION` in financial calculators |

**Evidence:** `backend/tests/phase15PersistenceAudit.test.ts` (cache vs durable separation).

### 3.3 Financial, AI, screener, comparison, research

- **Financial statements/ratios/health:** `backend/src/financial/` — deterministic calculators, Yahoo-backed inputs; tests `financialRoutes.test.ts`, `ratioCalculators.test.ts`, `healthScore.test.ts`.
- **Screener:** SQL functions + `financial_screener_metrics`; `screenerRepository` throws if DB unavailable (strict path); `phase11Screener.test.ts`, `screener.test.ts`.
- **AI research:** Gemini client with rate limits; `aiResearch.test.ts`, `geminiClient.test.ts`.
- **Comparison & research workbench:** Full route modules; `phase12Compare.test.ts`, `phase13Research.test.ts`.

### 3.4 Auth, private data, and P1-hardened paths

- Supabase Auth integration: `authService`, `requireAuth`, refresh endpoint, frontend session restore.
- **Private writes** gated: `shouldUseMemoryPersistence()` only when `NODE_ENV=test`; durable failures surface as `AppError` (e.g. watchlist write in `userRepository.ts`).
- Health/readiness: DB ping with timeout; readiness 503 when DB fails (tested in `health.test.ts`).
- FX: explicit statuses; no hardcoded 84 fallback (`fxCurrency.test.ts`).

### 3.5 News, alerts, portfolio

- News ingest + **PostgreSQL read** when not in test memory (`newsRepository.getNews` PostgREST path).
- Alert scheduler + evaluation: in-process 60s timer; `phase9AlertsNotifications.test.ts`.
- Portfolio ledger, valuation, import/export: `phase10Portfolio.test.ts`.

### 3.6 API contract & documentation automation

- Route inventory vs OpenAPI: `apiContract.test.ts`, `docs.test.ts` (**109** paths after auth refresh).
- CI: `.github/workflows/ci.yml` runs backend tests with dummy Supabase env.

### 3.7 Frontend surface

30 App Router pages including stock detail, market, screener, compare, portfolio, alerts, research, settings, auth/recovery. Client-side route gating via `AuthProvider` (no Next.js `middleware.ts`).

---

## 4. What is partially implemented

| Area | Current state | Gap |
|---|---|---|
| **Instrument canonical source** | Startup: disk cache → optional `syncFromDatabase`; ingest calls `syncToDatabase` | PG not authoritative on every cold start if disk cache loads first; 5000-row sync limit; sync failures are non-fatal |
| **Daily observations** | Upsert on provider fetch; read-through in `getHistoricalPrices` | No scheduled **EOD batch job** in `server.ts` (documented in `background-jobs-and-ingestion.md` only) |
| **Redis / dual-tier cache** | `CacheManager` documents two-tier; `isRedisOperational` always false | No `ioredis`/`redis`, no `REDIS_URL` in `env.ts` |
| **Background schedulers** | `alertScheduler.start(60_000)` hardcoded in `server.ts` | `.env.example` `ALERT_SCHEDULER_*` **not parsed** in `env.ts`; news ingestion **not auto-started** on boot |
| **Email alerts** | `RESEND_*` in example env, not in Zod schema | In-app notifications only |
| **Alert preferences** | DB + API exist | Evaluator does not fully honor per-channel/type flags (noted in `docs/notes.md`) |
| **RLS hardening** | Migration file ready | **Not applied**; live policy catalog unverified |
| **Migration verification** | `migrationInventory.test.ts` | No demonstrated clean apply/upgrade on disposable Postgres |
| **JWT RLS proof** | `liveRlsIsolation.test.ts` skips without staging | Service-role API isolation tested in memory only |
| **Prisma / legacy schema** | `_prisma_migrations` on live DB; `listings` 404 in P0 probe | No app code path; drift vs docs mentioning `companies`/`listings` |
| **Documentation** | Rich phase 14–18 reports | README/architecture still describe early-phase scope in places |

---

## 5. What is missing

1. **Staging migration apply/upgrade evidence** (INF-005 / P1-A).
2. **Applied `20261225100000_rls_ownership_hardening.sql`** on target environments.
3. **Live two-user JWT RLS test matrix** (P1-B).
4. **Authenticated browser E2E** with refresh + API restart persistence proof (P1-C).
5. **Backup restore drill** with measured RPO/RTO (P1-D).
6. **Redis L2 cache** and distributed rate-limit / job lease layer (documented target, not coded).
7. **Scheduled news ingestion** on server startup (only manual/API trigger via `ingestionManager`).
8. **EOD observation reconciliation job** (cron/scheduler wiring).
9. **Frontend automated tests** and Playwright/Cypress E2E.
10. **Email notification delivery** pipeline.
11. **Multi-replica leader election** for alerts/news/instrument jobs.
12. **Exhaustive live provider verification runbook execution** per deployment (Angel session/TOTP, Yahoo rate limits).

---

## 6. What needs modification (Stage 2+ candidates)

Prioritized by risk, not implementation order (see tracker):

| Priority | Modification | Rationale |
|---|---|---|
| P0 | Apply & verify RLS hardening migration on staging → production | Direct JWT write gaps in source SQL |
| P0 | Staging migration pipeline + policy/grant diff vs repo | Release blocker from P1 |
| P1 | Wire `ALERT_SCHEDULER_ENABLED` / interval from env in `server.ts` + `env.ts` | Config/docs drift |
| P1 | Start news ingestion scheduler optionally from env | Documented 5m job not running |
| P1 | Implement EOD observation scheduler | Canonical history completeness |
| P1 | Redis adapter behind `CacheManager` + `REDIS_URL` | Horizontal scale & shared stale/cache |
| P1 | Distributed mutex for `alertScheduler` / `ingestionManager` | Multi-instance duplicate work |
| P2 | Instrument startup: prefer `syncFromDatabase` over stale disk when configured | Canonical security master policy |
| P2 | Observation `quality_flag` / `adjustment_status` tied to provider semantics | Audit risk in P0 reports |
| P2 | Alert preference flags in `alertEvaluationService` | Product completeness |
| P2 | Reconcile README / `architecture.md` with current routes | Operator confusion |
| P3 | Remove or document legacy Prisma tables | Schema hygiene |
| P3 | Frontend test harness | Regression safety |

---

## 7. What to reuse (do not recreate)

| Asset | Reuse for Phase 2 |
|---|---|
| `MarketService` provider orchestration & provenance | Any quote/history work |
| `InstrumentRepository` + `ingest-instruments` script | Universe refresh; extend scheduling only |
| `observationRepository` upsert/read | EOD job should call existing upsert |
| `CacheManager` key generators & TTL patterns | Redis L2 should wrap same keys |
| `db/persistence.ts` + repository `shouldUseMemoryPersistence` pattern | All durable-write audits |
| `db/migrationInventory.ts` + `migrationInventory.test.ts` | Migration apply CI step |
| `supabase/migrations/*.sql` | Apply in order; do not duplicate tables in Prisma |
| `healthService` / readiness semantics | Ops drills |
| `apiContract.test.ts` + `routeInventory.ts` | Any new routes |
| Phase test suites (`phase8`–`phase15`, `fxCurrency`, `persistence`) | Regression after each DATA task |
| `packages/shared` domain types | API and UI contracts |
| Frontend `services/api/client.ts` + TanStack Query hooks | UI work only |

**Anti-patterns to avoid:** New parallel instrument store, second OHLCV table, mock quote providers in production paths, reintroducing silent in-memory fallbacks for private data outside `NODE_ENV=test`.

---

## 8. Database migration risks

| Risk | Detail | Mitigation |
|---|---|---|
| **Unapplied hardening migration** | `20261225100000_rls_ownership_hardening.sql` adds UPDATE policy on `watchlist_items`, tightens `WITH CHECK`, portfolio/research parent ownership, grants | Review on staging; apply before relying on direct Supabase client access |
| **No down migrations** | All files forward-only `IF NOT EXISTS` / `DROP POLICY IF EXISTS` | Snapshot before apply; PITR per `backup-and-recovery.md` |
| **Ordering dependency** | 10 files chronological `20261020213000` → `20261225100000` | Never reorder; use `listMigrationFiles()` order |
| **SECURITY DEFINER screener functions** | `screen_financial_companies` granted to `service_role` | Keep grants scoped; test after migration |
| **PostgREST vs SQL drift** | Table existence ≠ policy parity | Compare `pg_policies` after apply |
| **Production apply from dev `.env`** | P1 explicitly avoided applying to linked prod project | Use isolated staging project ID |
| **Legacy Prisma artifacts** | `_prisma_migrations`, missing `listings` | Inventory only; no destructive drops without operator sign-off |
| **Large instrument upsert** | Batches of 100 to `market_instruments` | Monitor timeout; consider background job (already batched) |

---

## 9. Architectural inconsistencies

```mermaid
flowchart LR
  subgraph docs [Documentation claims]
    D1[Two-tier Redis cache]
    D2[EOD cron 18:30 IST]
    D3[Scheduler env vars]
    D4[Phase 1 only README]
  end
  subgraph code [Runtime code]
    C1[Memory-only CacheManager]
    C2[On-demand observation upsert]
    C3[Fixed 60s alert timer]
    C4[Full multi-phase API]
  end
  D1 -.->|mismatch| C1
  D2 -.->|mismatch| C2
  D3 -.->|mismatch| C3
  D4 -.->|mismatch| C4
```

| Topic | Docs / ops | Code reality |
|---|---|---|
| Cache | Redis production setup, dual-tier | Memory only |
| Jobs | Alert, news, EOD, instrument daily | Alert fixed interval; news manual/implicit; no EOD cron in `server.ts` |
| AuthZ | RLS on private tables | API uses **service role**; app-layer `user_id` filters are primary for HTTP |
| Frontend protection | Implied secure routes | Client-side gate only; API is enforcement |
| Health | Historical reports conflict | Current code: readiness fails closed on DB (verified by tests) |
| News (historical P0) | Memory-only reads | **Fixed:** `getNews` uses PostgREST when not in test |
| Screener vs other repos | Strict throw | Correct inconsistency to **preserve** for screener |

---

## 10. External provider & credential dependencies

| Integration | Env vars (Zod in `env.ts`) | Role | If missing |
|---|---|---|---|
| **Supabase** | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Auth (via REST), all durable data | Readiness 503; private writes fail |
| **Angel One SmartAPI** | `ANGEL_API_KEY`, `ANGEL_CLIENT_ID`, `ANGEL_PASSWORD`, `ANGEL_TOTP_SECRET` | Primary NSE quotes/history | Yahoo fallback; `freshness: delayed` |
| **Yahoo Finance** | (none — public) | Fallback quotes, history, US, FX | 502 market errors if Angel also fails |
| **Google Gemini** | `GEMINI_API_KEY`, `AI_RESEARCH_ENABLED` | Research, screener interpret, compare AI | Features disabled or 503 when enabled without key |
| **Google News RSS** | none | News provider | Ingest skips unconfigured providers |
| **NSE/BSE announcement HTTP** | none | Corporate actions feed | Partial ingest |
| **Resend** | in `.env.example` only | Email (planned) | No email delivery |

**Credential handling:** Backend only for secrets; frontend uses anon session tokens. TOTP generation for Angel uses `otpauth` in angel client. **Never** commit `backend/.env`.

**Live validation:** Requires market hours, valid Angel session, and network access; automated tests mostly mock providers (`phase8News.test.ts` isolated).

---

## 11. Test & build inventory

| Suite | Files | Tests | Notes |
|---|---:|---:|---|
| Backend Vitest | 38 | 322 | Includes phase 6–18 journeys, migration/RLS inventory, API contract |
| Frontend | 0 | 0 | — |
| Shared package | 0 | 0 | Built via `tsc` |
| E2E browser | 0 | — | P1 used manual browser checks only |

**Key regression anchors for Phase 2:** `phase15PersistenceAudit.test.ts`, `migrationInventory.test.ts`, `rlsInventory.test.ts`, `marketRoutes.test.ts`, `persistence.test.ts`, `health.test.ts`, `fxCurrency.test.ts`, `apiContract.test.ts`.

---

## 12. Recommended implementation order (Stage 2 preview)

Stage 1 stops before coding. The tracker defers execution sequencing; high-level order:

1. **P1 staging migrations + RLS** — Prerequisite for safe WS1 DDL (see P1 audit reports).
2. **WS1** — Canonical instrument model ([02-database-architecture.md](./02-database-architecture.md)).
3. **WS2–WS3** — Provider module + ingestion pipelines.
4. **WS5–WS6** — Quality engine + durable jobs (ADR-003).
5. **WS7–WS9** — Corporate actions, freshness, instruments API.
6. **WS10–WS11** — Frontend + test sign-off against spec AC-001–AC-018.

Full row-level mapping: [02-implementation-tracker.md](./02-implementation-tracker.md).

---

## 13. Stage 1 exit criteria

| Criterion | Status |
|---|---|
| Repository audited (backend, frontend, shared, migrations, jobs, tests) | **Done** |
| Gaps classified (§3–§6) | **Done** |
| Reuse list (§7) | **Done** |
| Migration risks (§8) | **Done** |
| Provider dependencies (§10) | **Done** |
| Spec alignment & entity map (§14) | **Done** |
| Implementation plan WS1–WS11 + AC-001–AC-018 | **Done** ([02-implementation-tracker.md](./02-implementation-tracker.md)) |
| Target DB & provider architecture docs | **Done** ([02-database-architecture.md](./02-database-architecture.md), [03-provider-architecture.md](./03-provider-architecture.md)) |
| Source code modified | **No** (docs only) |

**Next step:** Sign off ADR-001 (SQL vs Prisma) and ADR-003 (job runtime). **Do not start Stage 2 migrations or module code** until approved.

---

## 14. Financial Data Intelligence spec alignment

### 14.1 Technology spec vs repository reality

| Spec assumption | Observed in repo | Phase 2 handling |
|---|---|---|
| Backend `server/` | `backend/src/` (Express) | New code under `backend/src/modules/financial-data/` |
| Prisma ORM | PostgREST + SQL migrations | Extend `supabase/migrations/` (ADR-001) |
| Redis cache/jobs | Memory cache; no Redis package | PG job queue first; optional Redis later |
| `GET /api/v1/instruments` | `GET /api/v1/stocks/*` | Add canonical routes; alias legacy paths |

### 14.2 Workstream readiness snapshot

| WS | Theme | Maturity | Primary gap |
|---|---|---|---|
| 1 | Canonical data model | **Partial** | Cross-exchange instrument + listings; provenance tables |
| 2 | Provider adapters | **Strong** | Consolidate under one registry; capability interfaces |
| 3 | Ingestion | **Partial** | Shareholding, corporate actions, durable provenance on all paths |
| 4 | Normalization | **Partial** | Financial statement normalization to relational model |
| 5 | Data quality | **Early** | `dataQuality.test.ts` (2 tests); no reconciliation service |
| 6 | Background jobs | **Weak** | EOD/news/instrument schedules documented but not wired in `server.ts` |
| 7 | Corporate actions | **Early** | `adjustment_status` column only |
| 8 | Freshness | **Partial** | Quote-level `DataFreshness`; no instrument dataset API |
| 9 | APIs | **Partial** | Stocks/financial routes exist; admin/quality/freshness missing |
| 10 | Frontend | **Partial** | 30 pages; limited freshness/error UX |
| 11 | Testing | **Strong backend** | No frontend tests; module-specific ingestion tests incomplete |

### 14.3 Required entities — existence check

| Entity | Present? | Location |
|---|---|---|
| Instrument (canonical) | Per-exchange rows only | `market_instruments` |
| InstrumentListing | No | — |
| Provider registry | In-code only | Angel/Yahoo/news providers |
| MarketObservation | Daily, symbol-keyed | `market_daily_observations` |
| FinancialStatement | Runtime Yahoo | Not durably normalized |
| FinancialMetric | Screener JSONB | `financial_screener_metrics` |
| CorporateAction | No | Announcements table only |
| DataSourceRecord | No | `source` text columns |
| DataQualityCheck | No | `quality_flag` on observations |
| IngestionJob | News runs only | `news_ingestion_runs` |
| CalculationVersion | Yes | `calculation_versions` |

Full target DDL: [02-database-architecture.md](./02-database-architecture.md).

### 14.4 Duplicate ingestion and anti-fabrication (spec rules)

| Rule | Status | Evidence |
|---|---|---|
| No dummy financial data | **Enforced in code** | Financial calculators null-handling; FX tests reject fabrication |
| Idempotent ingestion | **Enforced** | `ON CONFLICT` on instruments, observations, news `content_hash` |
| Provider failure → error state | **Enforced** | Market 502 paths; no zero-padding in history tests |

### 14.5 Acceptance criteria preview (spec §16)

See [02-implementation-tracker.md](./02-implementation-tracker.md) § Acceptance criteria. **Verified today:** AC-004, AC-006, AC-016, AC-017 (HTTP API path), AC-018. **Not started:** cross-exchange canonical identity, provenance table, durable multi-job history, distributed scheduling.

### 14.6 Recommended Stage 2 entry order

1. Sign ADR-001/003.  
2. WS1 migration + backfill plan on **staging** (after P1 migration pipeline).  
3. Scaffold `financial-data` module; **move** (not copy) Angel/Yahoo adapters.  
4. WS6 job table before enabling EOD scheduler.  
5. WS9 instruments API + freshness.  
6. WS10 frontend indicators.  

---

## 15. References (evidence paths)

- Migrations: `supabase/migrations/`
- Market core: `backend/src/market/`
- Persistence policy: `backend/src/db/persistence.ts`
- Server boot: `backend/src/server.ts`
- P1 reports: `docs/audit/P1_*.md`
- Persistence policy doc: `docs/data-persistence-policy.md`
- Market data doc: `docs/market-data.md`