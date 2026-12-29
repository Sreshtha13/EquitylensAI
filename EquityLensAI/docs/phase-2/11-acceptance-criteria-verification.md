# Phase 2 — Acceptance Criteria Verification (AC-001–AC-018)

**Last reviewed:** 2026-12-29  
**Backend tests:** 335+ Vitest (run `npm run test -w @equitylensai/backend`)

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| **AC-001** | No duplicate canonical instrument across NSE/BSE for same ISIN | **PARTIAL** | Schema + backfill; add ISIN collision test on prod data |
| **AC-002** | Observations with source provenance | **PARTIAL** | Historical ingest writes `data_source_records`; not all paths |
| **AC-003** | Provider adapters independent of research | **PARTIAL** | `backend/src/modules/financial-data/providers/` |
| **AC-004** | Failed providers never fabricate records | **VERIFIED** | `fxCurrency.test.ts`, market 502 paths |
| **AC-005** | Financial data normalized consistently | **PARTIAL** | `financial-normalizer.ts`, screener metrics |
| **AC-006** | Duplicate ingestion idempotent | **VERIFIED** | PG unique keys, `phase15PersistenceAudit.test.ts` |
| **AC-007** | Quality issues traceable | **PARTIAL** | `data_quality_checks` + reconciliation records |
| **AC-008** | Freshness available to frontend | **VERIFIED** | `/api/v1/data/freshness`, `DataFreshnessBanner`, `useCanonicalInstrument` |
| **AC-009** | Corporate actions represented | **PARTIAL** | `corporate_actions` sync + list API |
| **AC-010** | Historical adjustments reproducible | **PARTIAL** | `historicalPriceAdjustmentService`, `?adjustCorporateActions=true` |
| **AC-011** | Jobs survive restarts | **VERIFIED** | `ingestion_jobs` table + worker reattachment |
| **AC-012** | Retry with backoff | **VERIFIED** | `job-retry.service.ts`, `scheduled_for` on RPC `20261229120000` |
| **AC-013** | No duplicate concurrent claims | **VERIFIED** | `claim_next_ingestion_job` SKIP LOCKED |
| **AC-014** | Job history persistent | **VERIFIED** | `ingestion_jobs.execution_metadata` |
| **AC-015** | Provider health monitored | **VERIFIED** | `/api/v1/admin/providers/health`, `/api/v1/data/providers` |
| **AC-016** | Frontend operational | **VERIFIED** | `phase18UatJourneys.test.ts`, legacy `/stocks` preserved |
| **AC-017** | Auth / watchlists | **VERIFIED** | Phase 6/18 suites (confirm RLS on prod) |
| **AC-018** | Critical automated tests pass | **VERIFIED** | Full backend Vitest green |

## Manual / prod checks

1. Apply migrations: `20261228140000`, `20261229120000`.
2. Enable worker; run `npx tsx backend/scripts/enqueue-observation-backfill.ts`.
3. Optional: `FINANCIAL_DATA_QUOTE_RECONCILIATION_ENABLED=true` during market hours.
4. Validate `market_observations` row growth after EOD batch.

## Shareholding (out of band)

Structured promoter/FII/DII percentages remain **unavailable** without a licensed provider. API returns **announcements-only** filings or **503** — see `shareholdingService.ts`.