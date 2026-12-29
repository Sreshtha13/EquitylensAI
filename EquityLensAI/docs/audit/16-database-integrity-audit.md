# EquityLensAI — Database Integrity Audit

**Date:** 2026-12-30  
**Scope:** Repository schema (16 SQL migrations) plus a **read-only** PostgREST probe of the configured Supabase project used by `backend/.env`. No migrations were applied. No production rows were inserted, updated, or deleted.  
**Companions:**

- [17-financial-data-quality-report.md](./17-financial-data-quality-report.md)
- [18-instrument-reconciliation-report.md](./18-instrument-reconciliation-report.md)
- [19-data-provenance-report.md](./19-data-provenance-report.md)
- [20-corporate-actions-audit.md](./20-corporate-actions-audit.md)

This is **not** a full production verification. Live SQL catalog access (`information_schema`, `pg_policies`, `pg_indexes`, `supabase_migrations.schema_migrations`) was not available. PostgREST table existence and counts are evidence of reachability, not of policy/index parity.

---

## 0. Method

| Check | Result |
|---|---|
| Migration files | 16 files under `supabase/migrations/` |
| Tables created in SQL | 63 `public` tables |
| Views / triggers | None in repository SQL |
| Destructive SQL | No `DROP TABLE`, `TRUNCATE`, or unqualified `DELETE` |
| Live probe | Read-only PostgREST `GET` with `Prefer: count=exact` |
| Direct SQL | Not used (`psql` / Docker not required for this pass) |
| Secrets | Not recorded |

---

## 1. Migration history (repository)

| # | File | Role |
|---|---|---|
| 1 | `20261020213000_financial_screener.sql` | Screener metrics/coverage + `screen_financial_companies` |
| 2 | `20261021200000_auth_watchlists_preferences.sql` | Profiles, watchlists, favorites, preferences |
| 3 | `20261022200000_market_news_announcements.sql` | News, announcements, ingestion runs |
| 4 | `20261023200000_alerts_notifications.sql` | Alerts and notifications |
| 5 | `20261024200000_portfolio_tracking.sql` | Portfolios, transactions, snapshots |
| 6 | `20261025200000_advanced_screener_saved_strategies.sql` | Saved screens, screener runs |
| 7 | `20261026200000_saved_comparisons.sql` | Saved comparisons |
| 8 | `20261027200000_research_workbench_reports.sql` | Research projects/reports/notes |
| 9 | `20261028200000_canonical_instruments_and_history.sql` | `market_instruments`, `market_daily_observations`, calculation versions |
| 10 | `20261225100000_rls_ownership_hardening.sql` | Additive RLS/grant hardening |
| 11 | `20261228120000_financial_data_foundation.sql` | Canonical instruments, observations, statements, CA, jobs, provenance |
| 12 | `20261228140000_ingestion_job_rpc.sql` | Claim/complete job RPCs |
| 13 | `20261229120000_ingestion_job_retry_schedule.sql` | Complete-job overload with `scheduled_for` |
| 14 | `20261229140000_phase3_screener_filters.sql` | Screener function updates |
| 15 | `20261230120000_phase4_copilot_risk_valuation.sql` | Copilot, documents, red flags, valuation |
| 16 | `20261231120000_phase5_portfolio_market_intelligence.sql` | Brokers, tax, dividends, calendar events |

No down-migrations. Ordering is chronological by filename. `CREATE TABLE IF NOT EXISTS` makes re-apply mostly additive.

SECURITY DEFINER functions: `screen_financial_companies`, `claim_next_ingestion_job`, `complete_ingestion_job` (two signatures). Execute granted to `service_role`.

---

## 2. Live table probe (configured target, 2026-12-30)

Read-only. Counts are exact PostgREST `Content-Range` totals.

| Table | HTTP | Rows | Notes |
|---|---:|---:|---|
| `instruments` | 206 | 2815 | All `isin` null |
| `instrument_listings` | 206 | 2802 | NSE 2802, BSE 0 |
| `market_instruments` | 206 | 2802 | NSE 2802, BSE 0; all bridged (`canonical_instrument_id` not null) |
| `market_observations` | 200 | **0** | Canonical EOD store empty |
| `market_daily_observations` | 206 | 3038 | Legacy EOD store populated |
| `financial_statements` | 200 | **0** | Canonical statements unused |
| `financial_metrics` | 200 | **0** | Canonical metrics unused |
| `financial_screener_metrics` | 206 | 858 | 504 annual + 354 TTM |
| `financial_screener_coverage` | 200 | 1 | NSE expected 2731, `refresh_completed: false`, refreshed 2026-10-21 |
| `corporate_actions` | 200 | **0** | Structured CA empty |
| `corporate_announcements` | 206 | 698 | Feed present |
| `dividend_events` | 200 | 0 | |
| `investment_events` | 200 | 0 | Calendar source empty |
| `data_providers` | 206 | 5 | Seeded registry present |
| `data_source_records` | 200 | **0** | Provenance table unused |
| `data_quality_checks` | 206 | 10 | Quote reconciliation rows exist |
| `ingestion_jobs` | 200 | **0** | Queue empty |
| `calculation_versions` | 200 | 1 | `1.0.0` |
| `news_items` | 206 | 648 | |
| `red_flags` | **404** | — | Phase 4 table missing |
| `red_flag_evaluations` | **404** | — | Phase 4 table missing |
| `research_sessions` | **404** | — | Phase 4 table missing |
| `research_messages` | **404** | — | Phase 4 table missing |
| `valuation_models` | **404** | — | Phase 4 table missing |
| `document_uploads` | **404** | — | Phase 4 table missing |
| `broker_accounts` | 200 | 0 | Phase 5 table present |
| `tax_lots` | 200 | 0 | Phase 5 present |
| `event_subscriptions` | 200 | 0 | Phase 5 present |
| `alert_execution_runs` | 200 | 0 | Phase 5 present |
| `tax_rule_versions` | 200 | 0 | Phase 5 present |
| `_prisma_migrations` | 200 | 1 | Leftover; unused by app |

**Conclusion:** the configured database is **not** aligned with the 16-file repository chain. Phase 2 foundation tables exist. Phase 5 tables exist. **Phase 4 tables are absent**, which matches live `GET /risk/.../summary` → `PERSISTENCE_FAILED`. Phase 4/5 apply state was not confirmed via `schema_migrations` (not exposed on PostgREST).

---

## 3. Schema architecture (as designed)

The schema is layered, not replaced:

1. **User/product tables** — watchlists, portfolios, alerts, research (mixed `user_id` `uuid` vs `text`).
2. **Legacy market master** — `market_instruments` unique `(exchange, symbol)`; EOD in `market_daily_observations`.
3. **Canonical foundation** — `instruments` + `instrument_listings` + `market_observations` + `financial_statements` / `financial_metrics` + `corporate_actions`.
4. **Screener snapshot** — `financial_screener_metrics` keyed by symbol/exchange/period_type, not `instrument_id`.
5. **Phase 5 overlays** — `dividend_events`, `investment_events` keyed mainly by symbol/exchange.

Do not collapse these in one rewrite. Add bridges, backfills, and readers.

---

## 4. Integrity findings

### P0

**DB-001 Phase 4 tables missing on configured target**

| Field | Detail |
|---|---|
| Objects | `red_flags`, `red_flag_evaluations`, `research_sessions`, `valuation_models`, `document_uploads`, … |
| Expected | Migration 15 applied |
| Actual | PostgREST 404 `PGRST205` for those tables |
| Impact | Risk persistence fails; copilot/valuation durability unverified |
| Fix | Apply `20261230120000_phase4_copilot_risk_valuation.sql` on a staging copy first, then the configured target after review |

**DB-002 Dual instrument and EOD models, canonical stores empty**

| Field | Detail |
|---|---|
| Objects | `market_instruments` vs `instruments`; `market_daily_observations` (3038) vs `market_observations` (0) |
| Expected | Canonical observations populated or explicitly unused |
| Actual | Product history reads legacy daily table; freshness API reports `market_observations: missing` |
| Fix | Backfill canonical observations from verified daily bars, or point freshness at the store actually used |

**DB-003 Canonical financial tables empty while APIs serve Yahoo live**

| Field | Detail |
|---|---|
| Objects | `financial_statements` 0, `financial_metrics` 0 |
| Expected | Persisted statements with provenance |
| Actual | User-facing analysis is live Yahoo; DB statements unused |
| Fix | Persist all three statement types; keep live path as fallback |

**DB-004 RLS not enabled on public Phase 5 read tables**

| Field | Detail |
|---|---|
| Objects | `dividend_events`, `investment_events`, `tax_rule_versions` |
| Expected | `ENABLE ROW LEVEL SECURITY` plus policies |
| Actual | Policies created; ENABLE missing. `alert_execution_runs` has neither RLS nor policies |
| Fix | Additive migration enabling RLS; keep public SELECT policies |

### P1

**DB-005 ISIN unused on configured target** — 2815/2815 instruments have `isin` null. NSE/BSE merge cannot work.  
**DB-006 No BSE listings** — 0 BSE rows in `market_instruments` and `instrument_listings`.  
**DB-007 13 canonical instruments without listings** — 2815 instruments vs 2802 listings.  
**DB-008 `user_id` type split** — uuid on watchlists/portfolios; text on screens/research/copilot.  
**DB-009 Exchange vocabulary split** — `US` vs `NASDAQ`/`NYSE`.  
**DB-010 Symbol/exchange columns lack FKs** to listings on watchlists, alerts, portfolios, news.  
**DB-011 Screener coverage incomplete** — 858 metric rows vs 2731 expected; last refresh 2026-10-21; RELIANCE `is_stale: false` despite October retrieve.  
**DB-012 `data_source_records` empty** — provenance design unused.  
**DB-013 Job claim cannot reclaim `running`** — see background-processing audit.  
**DB-014 Hardening migration apply state unknown** — prior P1 report said unapplied; this pass could not read `pg_policies`.

### P2

- No views, no `updated_at` triggers.
- `saved_screens` lacks unique `(user_id, name)`.
- `corporate_actions` unique `(provider_id, external_reference)` allows multiple NULL references.
- News tables: public SELECT policies, grants not explicit in SQL.
- `_prisma_migrations` leftover.
- `financial_statements.units` default `millions` vs ingestion `actual`.
- Quality table columns are `validation_type` / `validation_status`, not `check_type`.

### P3

- Index gaps on `dividend_events.instrument_id`, `ingestion_jobs.instrument_id`.
- Two `complete_ingestion_job` overloads.

---

## 5. Relationships and constraints (high value)

| Area | PK / unique | FK | Gap |
|---|---|---|---|
| Canonical instrument | `instruments.id`; ISIN unique if present | listings → instruments RESTRICT | ISIN unused live |
| Listing | `(exchange, trading_symbol, series)` | instrument_id | `valid_to` unused; BSE empty |
| Legacy master | `(exchange, symbol)` | optional canonical id | Live ISIN also null in DB sample for RELIANCE |
| Daily OHLCV | `(exchange, symbol, trading_date)` | none | No instrument_id |
| Canonical OHLCV | instrument+provider+timestamp | instruments, providers | Table empty |
| Statements | instrument+type+scope+period+end | instruments, providers | Table empty; provider not in unique key |
| Screener | symbol+exchange+period_type | none | Overwrites history |
| CA | provider+external_reference | instruments | Table empty |
| Jobs | uuid | optional instrument/provider | Empty live |

---

## 6. What was not verified

- Live RLS policy catalog, grants, and indexes.
- Whether migration 10 (hardening) is applied.
- Whether migration 16 is fully applied beyond table existence.
- Direct comparison with `schema_migrations`.
- Replica/staging vs production distinction beyond “configured backend target”.

---

## 7. Prioritized remediation backlog

| Priority | Item | Action |
|---|---|---|
| P0 | Apply missing Phase 4 migration on staging, then configured target | Restores `red_flags` and related tables |
| P0 | Enable RLS on `dividend_events`, `investment_events`, `tax_rule_versions`; lock `alert_execution_runs` | Additive SQL |
| P0 | Stop treating empty canonical stores as current | Freshness and readers must name the store used |
| P1 | Populate ISIN and BSE listings | Required for dual-listing identity |
| P1 | Persist financial statements or document Yahoo-only as intentional | Close empty canonical tables |
| P1 | Backfill `market_observations` or retire it from freshness | Remove false “missing” |
| P1 | Refresh screener metrics; set `is_stale` from `retrieved_at` | Coverage 858/2731 |
| P1 | Write `data_source_records` on ingest | Provenance |
| P2 | Align `user_id` types and exchange enums | Long-running compatibility |
| P2 | Add FKs from symbol/exchange product tables to listings | After identity cleanup |
| P2 | Confirm hardening migration and live policies via SQL | Operator step |
| P3 | Drop or ignore `_prisma_migrations` after confirmation | Hygiene |

Do not drop legacy tables. Keep `market_instruments` and `market_daily_observations` until canonical readers are complete.
