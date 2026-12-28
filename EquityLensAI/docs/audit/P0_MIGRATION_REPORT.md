# EquityLensAI — P0 Migration Report

**Date:** 2026-12-24  
**Status:** File review complete. Clean apply, upgrade, and rollback **not executed**.

## Scope inspected

- Prisma client: **not present** in the application dependency stack.
- Canonical schema source: `supabase/migrations/*.sql` (9 files).
- Live database probe from baseline: application tables present; leftover `_prisma_migrations`; `listings` HTTP 404.

## Chronological migration inventory

| Order | File | Creates | Destructive operations |
|---|---|---|---|
| 1 | `20261020213000_financial_screener.sql` | `financial_screener_metrics`, `financial_screener_coverage` | None found (`DROP TABLE` / `TRUNCATE` / `DELETE FROM` absent) |
| 2 | `20261021200000_auth_watchlists_preferences.sql` | `user_profiles`, `watchlists`, `watchlist_items`, `user_favorites`, `user_preferences` | Policy drops only (`DROP POLICY IF EXISTS`) |
| 3 | `20261022200000_market_news_announcements.sql` | `news_items`, `company_news_associations`, `corporate_announcements`, `news_ingestion_runs` | None found |
| 4 | `20261023200000_alerts_notifications.sql` | `alert_rules`, `alert_events`, `notifications`, `notification_deliveries`, `user_alert_preferences` | Policy drops only |
| 5 | `20261024200000_portfolio_tracking.sql` | `portfolios`, `portfolio_transactions`, `portfolio_snapshots` | None found |
| 6 | `20261025200000_advanced_screener_saved_strategies.sql` | `saved_screens`, `screener_runs` | None found |
| 7 | `20261026200000_saved_comparisons.sql` | `saved_comparisons` | None found |
| 8 | `20261027200000_research_workbench_reports.sql` | `research_projects`, `research_reports`, `research_report_versions`, `research_notes` | None found |
| 9 | `20261028200000_canonical_instruments_and_history.sql` | `market_instruments`, `market_daily_observations`, `calculation_versions` | None found |

Migrations use `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. No down-migrations exist.

## Constraints and indexes observed in source

- Primary keys on all created tables.
- Foreign keys: watchlist items → watchlists; news associations → news items; portfolio transactions/snapshots → portfolios; research reports/notes → projects; report versions → reports; notification deliveries → notifications.
- Unique constraints include watchlist item identity, favorites identity, and news `content_hash`.
- Check constraints cover exchange enums, news source types, and association confidence.

## RLS enablement

RLS is enabled on the tables created by these migrations. Private tables generally use owner predicates. Public market/news tables grant SELECT. Financial screener tables revoke anon/authenticated access and grant service_role.

## Schema drift

| Item | Observation |
|---|---|
| Prisma | Application does not use Prisma; leftover `_prisma_migrations` remains on the live database |
| `listings` | Documented in older inventory; live probe returned 404 |
| `companies` / `exchanges` | Present on live DB from earlier foundation work; not created by the current nine-file chain |
| Docs | `docs/database-inventory.md` is stale versus current migrations and live tables |

## Apply / upgrade / rollback verification

| Check | Result |
|---|---|
| Fresh database apply | **NOT EXECUTED** — Docker and `psql` are not installed; no isolated staging database was available |
| Upgrade from existing schema | **NOT EXECUTED** |
| Rollback | **NOT AVAILABLE** — no down scripts. Recovery would depend on backup/PITR, which was also not demonstrated |
| Prisma schema vs database | Prisma schema is absent; comparison is SQL migrations vs live PostgREST table presence from baseline |

## Recovery procedure (documented, not demonstrated)

1. Do not apply unreviewed destructive SQL.
2. Take a backup before any future migration (`docs/backup-and-recovery.md`).
3. If a migration fails, restore from the last verified backup into an isolated instance.
4. Re-run application readiness (`GET /api/v1/health/ready`) after restore.

## Acceptance

A fresh database and an upgraded database have **not** both been shown to reach the expected schema in this P0 pass. INF-005 remains **BLOCKED**.
