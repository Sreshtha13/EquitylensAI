# EquityLensAI — P1 Migration Verification Report

**Date:** 2026-12-25  
**Branch:** `phase_2_part-1_stabilization`  
**Status:** BLOCKED — repository inventory complete; staging apply/upgrade not executed

## 1. Scope and constraints

This pass inventoried repository SQL, added automated inventory tests, and performed a read-only PostgREST table-existence probe against the configured database. Migrations were **not** applied. The configured `backend/.env` target is the documented production project `ywbgmgszdjiylmzgwjvz`. Applying or upgrading schema on that project is a production write and was not performed.

Local disposable Postgres/Supabase could not be started:

| Tool | Result |
|---|---|
| `docker` | not installed |
| `psql` | not installed |
| global `supabase` CLI | not on PATH |
| WSL | not installed |
| `npx supabase` | previously failed because Docker/Podman is unavailable |

## 2. Migration inventory

Canonical schema source: `supabase/migrations/*.sql`. Prisma is not used by the application.

| Order | File | Creates / changes | Destructive operations |
|---|---|---|---|
| 1 | `20261020213000_financial_screener.sql` | `financial_screener_metrics`, `financial_screener_coverage`, screener functions | None |
| 2 | `20261021200000_auth_watchlists_preferences.sql` | profiles, watchlists, items, favorites, preferences | `DROP POLICY IF EXISTS` only |
| 3 | `20261022200000_market_news_announcements.sql` | news, associations, announcements, ingestion runs | None |
| 4 | `20261023200000_alerts_notifications.sql` | alerts, events, notifications, deliveries, alert preferences | `DROP POLICY IF EXISTS` only |
| 5 | `20261024200000_portfolio_tracking.sql` | portfolios, transactions, snapshots | None |
| 6 | `20261025200000_advanced_screener_saved_strategies.sql` | saved screens, screener runs, expanded screener functions | None |
| 7 | `20261026200000_saved_comparisons.sql` | saved comparisons | None |
| 8 | `20261027200000_research_workbench_reports.sql` | research projects, reports, versions, notes | None |
| 9 | `20261028200000_canonical_instruments_and_history.sql` | instruments, daily observations, calculation versions | None |
| 10 | `20261225100000_rls_ownership_hardening.sql` | additive RLS/grant hardening | `DROP POLICY IF EXISTS` only; **not applied** |

Ordering is chronological by filename timestamp. No duplicate timestamps were found. Migrations use `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`. No down-migrations exist.

Dependencies:

- Watchlist items reference watchlists.
- News associations reference news items.
- Alert events reference alert rules; notification deliveries reference notifications.
- Portfolio transactions and snapshots reference portfolios.
- Research reports/notes reference projects; report versions reference reports.
- Screener runs may reference saved screens.

## 3. Tables, indexes, constraints, functions, RLS

Created application tables enable RLS. Private tables use owner predicates bound to `auth.uid()` or `auth.uid()::text`. Public market/news tables grant SELECT. Financial screener tables revoke anon/authenticated access. `screen_financial_companies` is `SECURITY DEFINER` with `search_path` set and execute granted to `service_role`.

Source gaps found in the original nine files:

- `watchlist_items` had SELECT/INSERT/DELETE policies and no UPDATE policy.
- Several UPDATE policies omitted explicit `WITH CHECK`.
- `portfolio_transactions` INSERT checked `user_id` without also requiring portfolio ownership.
- Research report/note INSERT checked `user_id` without also requiring project ownership.
- Alert tables had RLS policies but no explicit GRANT statements in the original migration.

Corrective additive migration `20261225100000_rls_ownership_hardening.sql` was authored for these gaps and left unapplied.

## 4. Live table-existence probe

Read-only `HEAD /rest/v1/<table>?select=*&limit=0` against host `ywbgmgszdjiylmzgwjvz.supabase.co`. No row payloads were printed.

| Table | HTTP status |
|---|---|
| `user_profiles` | 206 |
| `user_preferences` | 206 |
| `watchlists` | 206 |
| `watchlist_items` | 206 |
| `user_favorites` | 200 |
| `alert_rules` | 200 |
| `alert_events` | 200 |
| `notifications` | 200 |
| `notification_deliveries` | 200 |
| `user_alert_preferences` | 200 |
| `portfolios` | 206 |
| `portfolio_transactions` | 200 |
| `portfolio_snapshots` | 200 |
| `saved_screens` | 200 |
| `screener_runs` | 200 |
| `saved_comparisons` | 200 |
| `research_projects` | 206 |
| `research_reports` | 206 |
| `research_report_versions` | 206 |
| `research_notes` | 200 |
| `financial_screener_metrics` | 206 |
| `financial_screener_coverage` | 206 |
| `news_items` | 206 |
| `company_news_associations` | 206 |
| `corporate_announcements` | 206 |
| `news_ingestion_runs` | 200 |
| `market_instruments` | 206 |
| `market_daily_observations` | 206 |
| `calculation_versions` | 206 |
| `schema_migrations` | 404 |
| `_prisma_migrations` | 206 |

Interpretation:

- All current application tables created by repository migrations are reachable.
- Historical inventory that recorded `research_projects` as 404 is stale; the table now exists.
- PostgREST does not expose `schema_migrations`, so repository migration history could not be compared with a live tracking table.
- Leftover `_prisma_migrations` remains on the live database.
- Table existence is **not** proof that live RLS policies, grants, indexes, or constraints match repository SQL.

## 5. Schema drift

| Item | Observation | Status |
|---|---|---|
| Application tables | Present on configured database | Existence verified |
| Research tables | Previously 404; now reachable | Existence verified |
| `_prisma_migrations` | Present; unused by the app | Unexplained leftover |
| Foundation tables (`companies`, `exchanges`, `listings`) | Not created by the current 10-file chain | Not re-inventoried in this pass |
| Live RLS policy catalog | Requires SQL access | Unverified |
| Hardening migration | Authored, not applied | Drift until staging apply |
| `docs/database-inventory.md` | Stale relative to current tables | Documentation drift |

## 6. Apply / upgrade / rollback results

| Check | Result |
|---|---|
| Clean staging database created from migrations | **Not executed** — no disposable Postgres |
| Existing staging upgrade | **Not executed** — no isolated staging target |
| Application repositories against freshly migrated schema | **Not executed** |
| Production apply | **Not performed** |

## 7. Automated verification

`backend/tests/migrationInventory.test.ts` passed 7/7 in the full suite run:

- chronological unique filenames
- no `DROP TABLE` / `TRUNCATE` / `DELETE FROM`
- required tables created
- RLS enabled on created tables
- private-table policies present
- hardening migration adds `watchlist_items` UPDATE
- screener SECURITY DEFINER grants remain service-role scoped in source

## 8. Manual operator steps

1. Provision an isolated staging Supabase/Postgres instance that is not `ywbgmgszdjiylmzgwjvz`.
2. Install Docker or PostgreSQL client tools.
3. Apply `supabase/migrations/*.sql` in filename order to a clean database.
4. Apply the same chain to a copy of current staging data.
5. Compare `information_schema`, `pg_indexes`, `pg_policies`, and grants with the repository.
6. Review `20261225100000_rls_ownership_hardening.sql` before any production apply.
7. Query `supabase_migrations.schema_migrations` with a direct SQL connection; PostgREST does not expose it.

Do not apply unreviewed migrations to production.
