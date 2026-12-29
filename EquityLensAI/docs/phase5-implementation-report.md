# Phase 5 Implementation Report — Portfolio & Market Intelligence

## Executive summary

Phase 5 extends EquityLensAI with portfolio XIRR/TWR engines, broker consolidation APIs, Indian FIFO capital-gains estimates, dividend income summaries, portfolio risk analytics, investment calendar, enriched market overview (honest freshness/breadth/institutional placeholders), and frontend surfaces for calendar and portfolio intelligence.

## Status by feature (spec checklist)

| ID / Area | Status | Notes |
|-----------|--------|-------|
| PF-001 XIRR | **COMPLETE** (engine + API + UI) | `xirrEngine.ts`, `GET .../performance/xirr` |
| PF-002 TWR | **COMPLETE** (engine + API + UI) | `twrEngine.ts`, `GET .../performance/twr` |
| PF-003 Multi-broker | **PARTIAL** | CRUD + consolidated holdings API; broker name labels in memory |
| PF-004 Mutual funds | **PARTIAL** | `instrument_kind` + allocation bucket; no NAV provider |
| PF-005 ETFs | **PARTIAL** | Uses existing `assetType` / allocation |
| PF-006 Dividends | **PARTIAL** | Ledger receipts + event sync from corporate actions |
| PF-007–008 Indian tax | **PARTIAL** | FIFO lots + rule version seed; preliminary estimates only |
| PF-009 Risk | **PARTIAL** | Concentration + vol when history exists; beta blocked |
| PF-010 Allocation | **PARTIAL** | MF bucket + top-10; no target allocation history |
| PF-010 Import | **PARTIAL** | Reconciliation API; broker parsers not started |
| Portfolio dashboard | **PARTIAL** | Intelligence tab on portfolio detail |
| Investment calendar | **PARTIAL** | Backend + `/calendar` UI; ingest via API |
| Market intelligence | **PARTIAL** | Enriched overview; breadth/leaders unavailable honestly |
| Advanced alerts | **NOT STARTED** (new types) | DB migration adds types; evaluator not extended |
| Email/push notifications | **PARTIAL** | Schema supports `push`; delivery unchanged |
| Shareholding alerts | **BLOCKED** | Licensed feed required |
| Tests | **PARTIAL** | `phase5PortfolioIntelligence.test.ts` unit tests |

## Migrations

- `supabase/migrations/20261231120000_phase5_portfolio_market_intelligence.sql`

Apply with your Supabase workflow before using durable persistence.

## Key APIs

- Portfolio: `.../performance/xirr`, `.../performance/twr`, `.../risk`, `.../tax/*`, `.../dividends`, `.../brokers`, `.../holdings/consolidated`, `.../import/reconciliation`
- Calendar: `/api/v1/calendar/events`, `/calendar/subscriptions`, `/calendar/reminders`
- Market: `/api/v1/market/overview` (enriched)

## Known limitations

- FII/DII and market breadth remain **unavailable** without licensed feeds.
- MF NAV and broker statement parsers require additional providers.
- Tax figures are **estimates** — validate with a tax professional.
- Alert types `corporate_event` / `watchlist_metric` are migrated but not evaluated yet.