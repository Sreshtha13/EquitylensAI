# Phase 2 — Background Processing

**Status:** Implemented (PostgreSQL queue + in-process worker) — 2026-12-28

## Components

| Piece | Location | Role |
|---|---|---|
| Job table | `ingestion_jobs` (migration `20261228120000`) | Durable history, payload JSON, retry counters |
| Claim RPC | `claim_next_ingestion_job` (`20261228140000`) | `FOR UPDATE SKIP LOCKED` multi-instance safe |
| Complete RPC | `complete_ingestion_job` | Terminal state + metadata |
| Producer | `jobs/job-producer.service.ts` | API/admin enqueue helpers |
| Worker | `jobs/job-worker.service.ts` | Poll → claim → handler → complete |
| Scheduler | `jobs/job-scheduler.service.ts` | Optional intervals (stock master, news, corporate actions) |
| Retry | `jobs/job-retry.service.ts` | Backoff ISO for re-queue (memory mode) |

## Registered job types

- `STOCK_MASTER_SYNC` — Angel scrip master → canonical instruments
- `HISTORICAL_PRICE_BACKFILL` — OHLCV → `market_daily_observations` + `market_observations` + provenance
- `QUOTE_SNAPSHOT` — Live quote snapshot ingest
- `FINANCIAL_STATEMENT_SYNC` — Yahoo financials → `financial_statements` / `financial_metrics`
- `SYMBOL_MAPPING_SYNC` — Resolve symbol → canonical instrument (no download)
- `NEWS_SYNC` / `ANNOUNCEMENT_SYNC` — Existing news pipeline
- `CORPORATE_ACTION_SYNC` — Structured actions from announcement feed
- `SECTOR_CLASSIFICATION_SYNC` — Sector fields on instruments (no external GICS feed yet)
- `EOD_OBSERVATION_BATCH` — Admin/schedule fan-out: enqueue recent historical jobs for N instruments

## Runtime flags (`backend/.env`)

```env
FINANCIAL_DATA_WORKER_ENABLED=true
FINANCIAL_DATA_WORKER_POLL_MS=5000
# 0 = disabled
FINANCIAL_DATA_SCHEDULE_STOCK_MASTER_MS=86400000
FINANCIAL_DATA_SCHEDULE_NEWS_MS=3600000
FINANCIAL_DATA_SCHEDULE_CORPORATE_ACTION_MS=21600000
```

Worker and scheduler start from `backend/src/server.ts` when the worker flag is true. Graceful shutdown stops scheduler then worker.

## Admin triggers

- `POST /api/v1/admin/ingestion/jobs/stock-master`
- `POST /api/v1/admin/ingestion/jobs/eod-batch` — body `{ daysBack?, batchSize? }`
- `POST /api/v1/instruments/:id/ingest/historical-prices` (authenticated user)

## Operational checklist

1. Apply `supabase/migrations/20261228140000_ingestion_job_rpc.sql` on Supabase.
2. Set service role key in backend `.env`.
3. Enable worker; watch logs for claim/complete cycles.
4. Run `npx tsx backend/scripts/verify-financial-data-foundation.ts` after large backfills.

## Known gaps

- Retry re-queue sets status `pending` in memory mode; production RPC should honor `scheduled_for` delay (verify RPC body).
- No Redis/BullMQ — Phase 2b optional.
- Shareholding ingest job type intentionally omitted (no provider).