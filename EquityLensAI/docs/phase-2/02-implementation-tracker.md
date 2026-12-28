# Phase 2 — Implementation Tracker (DATA-001 … AC-018)

**Date:** 2026-12-28  
**Stage:** 1 complete (audit only). **No implementation rows are marked DONE** until Stage 2+ work lands.  
**Status legend:** `IMPLEMENTED` (already in codebase) · `PARTIAL` · `MISSING` · `VERIFY` (needs staging/live proof) · `BLOCKED` (external infra)

---

## Summary dashboard

| Bucket | IMPLEMENTED | PARTIAL | MISSING / VERIFY | BLOCKED |
|---|---:|---:|---:|---:|
| DATA-001–DATA-018 | 6 | 7 | 3 | 2 |
| AC-001–AC-018 | 4 | 3 | 7 | 4 |

---

## Implementation tasks (DATA-001–DATA-018)

| ID | Title | Current status | Codebase mapping / reuse | Affected files (Stage 2) | Depends on | Testing strategy |
|---|---|---|---|---|---|---|
| **DATA-001** | Staging migration apply pipeline (clean + upgrade) | **BLOCKED** | Inventory: `backend/src/db/migrationInventory.ts`, tests: `migrationInventory.test.ts`; reports: `docs/audit/P1_MIGRATION_VERIFICATION_REPORT.md` | `supabase/migrations/*.sql`, CI workflow, optional `scripts/apply-migrations.sh` | Disposable Postgres/Supabase | Run ordered SQL on empty DB; run `migrationInventory.test.ts`; smoke PostgREST HEAD on all tables; document version |
| **DATA-002** | Apply RLS ownership hardening migration | **MISSING** (authored, unapplied) | `supabase/migrations/20261225100000_rls_ownership_hardening.sql`; inventory tests assert `watchlist_items` UPDATE policy | Same migration file; Supabase SQL editor or CLI | DATA-001 | `rlsInventory.test.ts`; live JWT matrix (AC-003); compare `pg_policies` to repo |
| **DATA-003** | Prisma legacy drift resolution (no new Prisma ORM) | **VERIFY** | No Prisma in `backend/package.json`; live `_prisma_migrations` noted in P0/P1 probes | Docs only unless operator drops legacy tables; **do not** add Prisma client without ADR | DATA-001 | Document decision; optional SQL inventory script; ensure app never references `listings` |
| **DATA-004** | PostgreSQL-first instrument master at startup | **PARTIAL** | `initializeInstruments()` in `market/instruments/ingestion.ts`; `syncFromDatabase` / disk cache / seed | `ingestion.ts`, `instruments/repository.ts`, `server.ts` | DATA-001 (table exists) | `instrumentRepository.test.ts`, `instrumentIngestion.test.ts`; staging restart with empty disk, PG populated |
| **DATA-005** | Scheduled + CLI instrument master refresh | **PARTIAL** | `npm run ingest:instruments`; `POST /api/v1/stocks/ingest`; `syncToDatabase()` after ingest | `ingestion.ts`, `stocksController.ts`, `env.ts` (new schedule vars), `server.ts` | DATA-004 | Ingest dry-run on staging; row count vs `market_instruments`; idempotent re-run |
| **DATA-006** | Daily observation read-through & async upsert | **IMPLEMENTED** | `marketService.getHistoricalPrices` + `observationRepository` | Minor: logging/metrics only | DATA-001 | `phase15PersistenceAudit.test.ts`, `marketRoutes.test.ts`; API history with seeded PG rows |
| **DATA-007** | EOD observation batch ingestion job | **MISSING** | Upsert exists (`observationRepository.upsertDailyObservations`); doc-only schedule in `background-jobs-and-ingestion.md` | New job module or extend `ingestion.ts`, `server.ts`, `env.ts` | DATA-005, DATA-006 | Unit test with mocked provider; staging cron window; row counts in `market_daily_observations` |
| **DATA-008** | Quote pipeline provenance & stale-if-error | **IMPLEMENTED** | `marketService.getQuote`, Angel→Yahoo, `memoryCache` TTL 10/60s | Tune TTL in config if needed | Angel/Yahoo creds | `marketRoutes.test.ts`, `dataQuality.test.ts`; live spot check during market hours (AC-009–AC-010) |
| **DATA-009** | Historical interval & MAX-range policy | **IMPLEMENTED** | Yahoo for `1900-01-01` MAX; Angel bounded ranges | `marketService.ts` | — | `marketRoutes.test.ts`; verify `source: canonical_db` when PG hit |
| **DATA-010** | Financial screener metrics durability | **IMPLEMENTED** | `ai/screener/screenerRepository.ts` strict path; `ingest:screener` script | `scripts/ingest-screener-financials.ts` | Supabase + metrics table | `screenerRepository.test.ts`, `phase11Screener.test.ts` |
| **DATA-011** | News/announcements PostgreSQL read path | **IMPLEMENTED** | `newsRepository.getNews` / `getAnnouncements` PostgREST when not test | — | — | `phase8News.test.ts` (mocked fetch) |
| **DATA-012** | Private repository durable-write audit completion | **PARTIAL** | `persistence.ts`; repos throw on failed writes; instrument disk save still soft-fails | Remaining: `instruments/repository.ts` saveToDisk, any repo without throw | — | `persistence.test.ts`; extend to every private repo; staging write failure injection |
| **DATA-013** | Redis L2 for `CacheManager` | **MISSING** | Stub `redisOperational: false` in `cacheManager.ts`; docs `redis-production-setup.md` | `cacheManager.ts`, `env.ts`, `package.json`, health deps | Redis instance | `memoryCache.test.ts` + new redis integration test with test container; AC-016 |
| **DATA-014** | Distributed rate limits & job mutex | **MISSING** | In-memory `rateLimit.ts`, `isEvaluating` / `isIngesting` flags | `rateLimit.ts`, `alertScheduler.ts`, `ingestionJob.ts` | DATA-013 | Multi-instance simulation test; AC-016 |
| **DATA-015** | Wire scheduler env (alerts, news, instruments) | **PARTIAL** | `.env.example` has `ALERT_SCHEDULER_*`; `server.ts` ignores them; news not scheduled | `env.ts`, `server.ts`, `alertScheduler.ts`, `ingestionJob.ts` | — | `env.test.ts` new cases; `health.test.ts` worker check; manual boot with flags |
| **DATA-016** | Multi-replica safe ingestion & alerts | **MISSING** | Idempotent upserts only; no cross-node lease | Builds on DATA-013–DATA-015 | DATA-013, DATA-014 | Load test two processes; duplicate run metrics |
| **DATA-017** | Calculation version registry consistency | **PARTIAL** | `CALCULATION_VERSION`, `calculation_versions` table, screener run snapshots | `screenerRunRepository.ts`, `savedScreenService.ts`, portfolio/compare if needed | — | `phase15PersistenceAudit.test.ts` § snapshots; bump version integration test |
| **DATA-018** | API provenance metadata completeness | **PARTIAL** | Quotes/history carry `source`, `freshness`; financial UI varies | Audit controllers + shared types | DATA-008 | `dataQuality.test.ts`; contract snapshot in `apiContract.test.ts` |

---

## Acceptance criteria (AC-001–AC-018)

| ID | Acceptance gate | Status | Evidence today | Unblocks when | Verification method |
|---|---|---|---|---|---|
| **AC-001** | Clean staging DB: all 10 migrations apply without error | **BLOCKED** | `migrationInventory.test.ts` source-only | DATA-001 | SQL apply log + table HEAD probe |
| **AC-002** | Upgrade path: migrations 1→10 on copy of prod schema | **BLOCKED** | Not executed | DATA-001 | Staging clone + diff |
| **AC-003** | Two-user JWT RLS matrix: no cross-user read/write | **BLOCKED** | `liveRlsIsolation.test.ts` skips; memory tests pass | DATA-002 | `LIVE_RLS_TEST=1` on staging project |
| **AC-004** | Authenticated CRUD survives browser refresh + API restart | **VERIFY** | No E2E framework | DATA-012, staging users | Manual or new Playwright suite |
| **AC-005** | Backup restore drill with RPO/RTO recorded | **BLOCKED** | P1 backup report | Operator infra | Restore to isolated project |
| **AC-006** | Readiness 503 when DB unavailable; liveness 200 | **IMPLEMENTED** (mocked) | `health.test.ts` 12/12 | Staging outage drill | Stop DB/network on staging |
| **AC-007** | Portfolio FX never fabricates rates | **IMPLEMENTED** | `fxCurrency.test.ts` 13/13 | — | Re-run on each portfolio change |
| **AC-008** | OpenAPI matches Express route registry | **IMPLEMENTED** | `apiContract.test.ts` 5/5, 109 paths | — | Re-run when routes change |
| **AC-009** | NSE quote `freshness: live` when Angel configured | **VERIFY** | Provider tests mocked | Angel credentials | Live `GET .../quote` during session |
| **AC-010** | Yahoo fallback tagged `delayed` / not live | **IMPLEMENTED** | Normalizers + tests | — | Force Angel failure in staging |
| **AC-011** | Search only returns canonical instrument universe | **IMPLEMENTED** | `instrumentRepository.search` | DATA-004 | Search regression tests |
| **AC-012** | History null-safe OHLC; no zero padding | **IMPLEMENTED** | `dataQuality.test.ts`, shared contracts | — | API contract tests |
| **AC-013** | Screener runs persist `calculation_version` + snapshot | **PARTIAL** | Phase 15 tests + repos | DATA-017 | `phase11Screener.test.ts` + DB row inspect |
| **AC-014** | News ingest idempotent via content hash | **IMPLEMENTED** | `phase8News.test.ts` | — | Re-ingest same feed |
| **AC-015** | Alert evaluator honors user preference flags | **MISSING** | In-app channel only partially | DATA-015 + evaluator | `phase9AlertsNotifications.test.ts` extended |
| **AC-016** | Redis optional: memory fallback, no user-visible error | **MISSING** | — | DATA-013 | Unit + staging with/without `REDIS_URL` |
| **AC-017** | Full backend suite green (≥322 tests) | **IMPLEMENTED** | 2026-12-28 run | — | `npm run test -w @equitylensai/backend` |
| **AC-018** | Production release checklist signed with Phase 2 evidence | **MISSING** | Phase 1 BLOCKED | AC-001–AC-007, AC-004 | `docs/production-release-checklist.md` update |

---

## Cross-reference: product README phases vs this program

| README phase | Relationship to DATA tasks |
|---|---|
| README Phase 2 (market data) | Mostly **IMPLEMENTED** — DATA-008–DATA-011 are verify/harden, not greenfield |
| README Phase 3+ (financial, AI, screener…) | **IMPLEMENTED** in codebase; Phase 2 program does not re-build |
| Phase 1 stabilization (P1) | Overlaps DATA-001, DATA-002, DATA-012, AC-003–AC-007 |

---

## Recommended execution waves (Stage 2)

```text
Wave 1 — Schema & security truth
  DATA-001 → DATA-002 → DATA-003
  Gates: AC-001, AC-002, AC-003

Wave 2 — Canonical market data ops
  DATA-004 → DATA-005 → DATA-006 → DATA-007
  Gates: AC-009, AC-010, AC-011, AC-012

Wave 3 — Durability & schedulers
  DATA-012 → DATA-015 → DATA-011 (verify only)
  Gates: AC-004, AC-014, AC-015

Wave 4 — Scale tier
  DATA-013 → DATA-014 → DATA-016
  Gates: AC-016

Wave 5 — Reproducibility & release
  DATA-017 → DATA-018
  Gates: AC-013, AC-017, AC-018 (+ AC-005 when infra ready)
```

---

## Dependency graph (critical path)

```mermaid
flowchart TD
  DATA001[DATA-001 Migration apply]
  DATA002[DATA-002 RLS hardening]
  DATA004[DATA-004 PG instrument startup]
  DATA007[DATA-007 EOD job]
  DATA013[DATA-013 Redis L2]
  DATA015[DATA-015 Scheduler env]
  AC003[AC-003 JWT RLS]
  AC004[AC-004 Persistence E2E]
  AC018[AC-018 Release sign-off]
  DATA001 --> DATA002
  DATA001 --> DATA004
  DATA004 --> DATA007
  DATA002 --> AC003
  DATA012[DATA-012 Write audit] --> AC004
  DATA013 --> AC016[AC-016 Redis optional]
  DATA001 --> AC001[AC-001 Clean migrate]
  AC003 --> AC018
  AC004 --> AC018
  AC005[AC-005 Restore drill] --> AC018
```

---

## File touch index (primary modules)

| Domain | Paths |
|---|---|
| Migrations | `supabase/migrations/` |
| DB access | `backend/src/db/postgrest.ts`, `persistence.ts`, `client.ts`, `migrationInventory.ts` |
| Market | `backend/src/market/marketService.ts`, `instruments/`, `observations/`, `providers/`, `cache/` |
| Jobs | `backend/src/server.ts`, `alerts/services/alertScheduler.ts`, `news/jobs/ingestionJob.ts` |
| Config | `backend/src/config/env.ts`, `backend/.env.example` |
| Health | `backend/src/services/healthService.ts` |
| Tests | `backend/tests/phase15PersistenceAudit.test.ts`, `migrationInventory.test.ts`, `rlsInventory.test.ts`, `liveRlsIsolation.test.ts`, `marketRoutes.test.ts`, `persistence.test.ts` |
| Frontend | `frontend/services/api/`, `frontend/app/**` (E2E only for AC-004) |
| Contracts | `packages/shared/src/domain.ts` |
| CI | `.github/workflows/ci.yml` |

---

## Testing strategy (Phase 2 overall)

| Layer | Tooling | When to run |
|---|---|---|
| Unit / module | Vitest (`backend/tests/*.test.ts`) | Every DATA task |
| Migration source integrity | `migrationInventory.test.ts`, `rlsInventory.test.ts` | Before/after SQL changes |
| API contract | `apiContract.test.ts`, `docs.test.ts` | Route or OpenAPI changes |
| Persistence semantics | `persistence.test.ts`, `phase15PersistenceAudit.test.ts` | DATA-004–DATA-012 |
| Security isolation | `securityCrossUser.test.ts` + staging `liveRlsIsolation.test.ts` | DATA-002, AC-003 |
| Provider / market | `marketRoutes.test.ts`, `dataQuality.test.ts` + manual live (AC-009–AC-010) | DATA-008 |
| Regression gate | Full `npm run test -w @equitylensai/backend` | AC-017 before merge |
| E2E (to add) | Playwright recommended in P1 reports | AC-004 |
| Load / multi-instance | `backend/tests/performance/` (optional) | DATA-016 |

---

## Change log

| Date | Event |
|---|---|
| 2026-12-28 | Stage 1 audit created; all DATA/AC rows baseline-assessed from repository state |