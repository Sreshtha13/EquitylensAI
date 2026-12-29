# Phase 2 — Ingestion Pipelines

**Status:** Implemented in `backend/src/modules/financial-data/ingestion/` — 2026-12-28

## Shared execution pattern

All ingestion handlers return `IngestionRunResult` and follow: validate payload → fetch provider data → normalize → resolve instrument → quality checks → persist (PostgREST when durable) → provenance → job metadata.

`ingestion-pipeline.ts` centralizes steps for financial-statement style flows.

## Services

| Service | Job type | Persistence |
|---|---|---|
| `stock-master.service.ts` | `STOCK_MASTER_SYNC` | `instruments`, `instrument_listings`, `market_instruments` |
| `historical-price.service.ts` | `HISTORICAL_PRICE_BACKFILL` | `market_daily_observations`, `market_observations`, provenance |
| `quote.service.ts` | `QUOTE_SNAPSHOT` | Quote snapshot + freshness |
| `financial-statement.service.ts` | `FINANCIAL_STATEMENT_SYNC` | `financial_statements`, `financial_metrics` |
| `symbol-mapping.service.ts` | `SYMBOL_MAPPING_SYNC` | Lookup only |
| `news.service.ts` | `NEWS_SYNC`, `ANNOUNCEMENT_SYNC` | Delegates to existing news jobs |
| `corporate-action.service.ts` | `CORPORATE_ACTION_SYNC` | `corporate_actions` from announcements |
| `sector-classification.service.ts` | `SECTOR_CLASSIFICATION_SYNC` | Instrument sector fields |
| `eod-observation.service.ts` | `EOD_OBSERVATION_BATCH` | Enqueues child `HISTORICAL_PRICE_BACKFILL` jobs |
| `shareholding.service.ts` | — | Not wired (no provider; API returns 503) |

## Triggers

- **User:** `POST /api/v1/instruments/:id/ingest/historical-prices`
- **Admin:** stock master, EOD batch (see [07-background-processing.md](./07-background-processing.md))
- **Worker schedules:** optional env-driven intervals

## Backfill scripts

- `backend/scripts/backfill-canonical-instruments.ts` — link `market_instruments.canonical_instrument_id`
- `backend/scripts/verify-financial-data-foundation.ts` — row counts and RPC presence