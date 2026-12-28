# After applying `20261225100000_rls_ownership_hardening.sql` on Supabase

Use this checklist when the migration was run in the **SQL Editor** (not necessarily via Supabase CLI).

## 1. Confirm the **full** script ran

The file is ~200 lines. Critical sections are **not** only the `GRANT` block at the end:

- `watchlist_items` **UPDATE** policy (lines 5–20)
- `WITH CHECK` on `user_profiles`, `watchlists`, `portfolios`, `portfolio_transactions`
- Research/screener ownership policies
- Final `GRANT` statements (lines 190–199)

If you only ran a selected fragment, re-run the **entire** file from the repo:  
`supabase/migrations/20261225100000_rls_ownership_hardening.sql`

## 2. Confirm earlier migrations were already applied

This is migration **10 of 11** in repo order. Earlier files (financial screener → market instruments → …) must exist or the hardening script will fail on missing tables.

From project root (uses `backend/.env`, read-only HEAD requests):

```powershell
npx tsx backend/scripts/probe-schema-existence.ts
```

Expect HTTP 200/`[]` for application tables, not 404.

## 3. Verify policies in Supabase Dashboard

**Authentication → Policies** (or SQL):

```sql
select tablename, policyname, cmd
from pg_policies
where schemaname = 'public'
  and tablename in ('watchlist_items', 'watchlists', 'portfolios', 'portfolio_transactions')
order by tablename, policyname;
```

You should see **Users can update items in own watchlists** on `watchlist_items` with command `UPDATE`.

## 4. Product smoke tests (recommended)

With a real user session (browser or app):

1. **Watchlist reorder** — change sort order; should persist after refresh (this was the main gap before hardening).
2. **Portfolio** — edit name/holdings; another user must not see your data via direct Supabase client if you use anon JWT anywhere.
3. **Screener** — delete own screener run if exposed in UI.

The Express API uses the **service role** for most writes; RLS mainly protects **direct PostgREST/Supabase client** access from the frontend.

## 5. Automated tests (local, no production writes)

```powershell
npm run test -w @equitylensai/backend -- tests/migrationInventory.test.ts tests/rlsInventory.test.ts
```

**Live two-user JWT RLS proof** (`liveRlsIsolation.test.ts`) intentionally **refuses** the documented production project. Use an **isolated staging** Supabase project and:

`LIVE_RLS_TEST=1 STAGING_SUPABASE_URL=... STAGING_SUPABASE_ANON_KEY=...`

## 6. Migration history bookkeeping

SQL Editor runs do **not** automatically insert into Supabase CLI migration history. For team traceability, either:

- Record in your runbook: date, operator, project ref, “applied full `20261225100000_rls_ownership_hardening.sql`”, or  
- Use `supabase migration repair` / CLI push on staging so `supabase_migrations.schema_migrations` matches the repo.

## 7. Next: Stage 2 financial data foundation

Apply the **next** repo migration (do not skip order):

`supabase/migrations/20261228120000_financial_data_foundation.sql`

Then run instrument backfill (script to be added in Stage 2 code) before relying on canonical `instruments` / `instrument_listings` in APIs.