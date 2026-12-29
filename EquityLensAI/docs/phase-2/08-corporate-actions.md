# Phase 2 — Corporate Actions & Adjusted Prices

**Status:** Implemented (sync + adjustment API) — 2026-12-29

## Structured storage

- Table: `corporate_actions` (migration `20261228120000`)
- Ingest: `CORPORATE_ACTION_SYNC` job maps exchange announcements into typed rows
- Read: `GET /api/v1/instruments/:id/corporate-actions`

## Adjusted historical prices

- Service: `historicalPriceAdjustmentService.ts` (calculation version `1.0.0`)
- Applies **stock_split** and **bonus** ratios backward from `ex_date` / `effective_date`
- Query flag: `GET /api/v1/instruments/:id/historical-prices?adjustCorporateActions=true`
- Same flag on `/observations` — response may include `priceAdjustment` metadata

Dividend cash adjustments are **not** applied in v1 (no silent total-return series).

## Tests

- `backend/tests/corporateActionAdjustment.test.ts`