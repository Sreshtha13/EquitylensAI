# Phase 2 — Data Freshness & Monitoring

**Status:** Implemented — 2026-12-28

## API

`GET /api/v1/data/freshness/:instrumentId` — aggregated snapshot per canonical instrument.

Response shape (`InstrumentFreshnessSnapshot`):

- `overallStatus` — derived from live quote attempt (`current` | `delayed` | `stale` | `missing` | `provider_unavailable`)
- `datasets[]` — `live_quote`, `market_observations`, `financial_statements` with per-dataset status and `lastSuccessfulIngestionAt`
- `checkedAt` — server ISO timestamp

## Staleness policies

Defined in `quality/stale-data.service.ts`:

| Dataset | Max age |
|---|---|
| `live_quote` | 60s |
| `market_observations` | 36h |
| `financial_statements` | 120d |

`DataFreshnessService` uses these policies for observation and financial statement rows (PG `ingested_at` when durable store is configured).

## Provider health

`GET /api/v1/admin/providers/health` — registry adapters + legacy news providers.

`GET /api/v1/data/providers` — public provider catalog from `data_providers`.

## Frontend

- `hooks/useCanonicalInstrument.ts` — search + freshness for stock detail
- `components/stock/DataFreshnessBanner.tsx` — surfaces `overallStatus` on stock pages

## Gaps

- Quotes on stock UI still use legacy `/api/v1/stocks` hooks; freshness is advisory until canonical quote path is unified.
- Reconciliation across providers not yet reflected in freshness (see `provider-reconciliation.service.ts` scaffold).