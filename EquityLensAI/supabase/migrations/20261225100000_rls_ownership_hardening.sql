-- Phase 1: Additive RLS ownership hardening.
-- Safe for existing data: no table drops, truncates, or column type changes.
-- Do not apply to production until reviewed against a staging database.

-- Watchlist item reorder updates sort_order and previously had no UPDATE policy.
drop policy if exists "Users can update items in own watchlists" on public.watchlist_items;
create policy "Users can update items in own watchlists"
  on public.watchlist_items for update
  using (
    exists (
      select 1 from public.watchlists w
      where w.id = watchlist_items.watchlist_id and w.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.watchlists w
      where w.id = watchlist_items.watchlist_id and w.user_id = auth.uid()
    )
  );

-- Prevent ownership reassignment on profile and watchlist updates.
drop policy if exists "Users can update own profile" on public.user_profiles;
create policy "Users can update own profile"
  on public.user_profiles for update
  using (auth.uid() = auth_user_id)
  with check (auth.uid() = auth_user_id);

drop policy if exists "Users can update own watchlists" on public.watchlists;
create policy "Users can update own watchlists"
  on public.watchlists for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can upsert own preferences" on public.user_preferences;
create policy "Users can upsert own preferences"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Portfolio updates must keep the authenticated owner.
drop policy if exists "Users can update own portfolios" on public.portfolios;
create policy "Users can update own portfolios"
  on public.portfolios for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Transactions must belong to both the authenticated user and that user's portfolio.
drop policy if exists "Users can insert own transactions" on public.portfolio_transactions;
create policy "Users can insert own transactions"
  on public.portfolio_transactions for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.portfolios p
      where p.id = portfolio_transactions.portfolio_id
        and p.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own transactions" on public.portfolio_transactions;
create policy "Users can update own transactions"
  on public.portfolio_transactions for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.portfolios p
      where p.id = portfolio_transactions.portfolio_id
        and p.user_id = auth.uid()
    )
  );

-- Snapshot writes were previously limited to service-role bypass.
drop policy if exists "Users can insert own portfolio snapshots" on public.portfolio_snapshots;
create policy "Users can insert own portfolio snapshots"
  on public.portfolio_snapshots for insert
  with check (
    exists (
      select 1 from public.portfolios p
      where p.id = portfolio_snapshots.portfolio_id
        and p.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own portfolio snapshots" on public.portfolio_snapshots;
create policy "Users can update own portfolio snapshots"
  on public.portfolio_snapshots for update
  using (
    exists (
      select 1 from public.portfolios p
      where p.id = portfolio_snapshots.portfolio_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.portfolios p
      where p.id = portfolio_snapshots.portfolio_id
        and p.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete own portfolio snapshots" on public.portfolio_snapshots;
create policy "Users can delete own portfolio snapshots"
  on public.portfolio_snapshots for delete
  using (
    exists (
      select 1 from public.portfolios p
      where p.id = portfolio_snapshots.portfolio_id
        and p.user_id = auth.uid()
    )
  );

-- Saved screens, comparisons, and research used USING without WITH CHECK.
drop policy if exists "Users can update own saved screens" on public.saved_screens;
create policy "Users can update own saved screens"
  on public.saved_screens for update
  using (auth.uid()::text = user_id or current_user = 'service_role')
  with check (auth.uid()::text = user_id or current_user = 'service_role');

drop policy if exists "Users can update own saved comparisons" on public.saved_comparisons;
create policy "Users can update own saved comparisons"
  on public.saved_comparisons for update
  using (auth.uid()::text = user_id or current_user = 'service_role')
  with check (auth.uid()::text = user_id or current_user = 'service_role');

drop policy if exists "Users can update own research projects" on public.research_projects;
create policy "Users can update own research projects"
  on public.research_projects for update
  using (auth.uid()::text = user_id or current_user = 'service_role')
  with check (auth.uid()::text = user_id or current_user = 'service_role');

drop policy if exists "Users can create own research reports" on public.research_reports;
create policy "Users can create own research reports"
  on public.research_reports for insert
  with check (
    (auth.uid()::text = user_id or current_user = 'service_role')
    and exists (
      select 1 from public.research_projects p
      where p.id = research_reports.research_project_id
        and (auth.uid()::text = p.user_id or current_user = 'service_role')
    )
  );

drop policy if exists "Users can update own research reports" on public.research_reports;
create policy "Users can update own research reports"
  on public.research_reports for update
  using (auth.uid()::text = user_id or current_user = 'service_role')
  with check (
    (auth.uid()::text = user_id or current_user = 'service_role')
    and exists (
      select 1 from public.research_projects p
      where p.id = research_reports.research_project_id
        and (auth.uid()::text = p.user_id or current_user = 'service_role')
    )
  );

drop policy if exists "Users can create own research notes" on public.research_notes;
create policy "Users can create own research notes"
  on public.research_notes for insert
  with check (
    (auth.uid()::text = user_id or current_user = 'service_role')
    and exists (
      select 1 from public.research_projects p
      where p.id = research_notes.research_project_id
        and (auth.uid()::text = p.user_id or current_user = 'service_role')
    )
  );

drop policy if exists "Users can update own research notes" on public.research_notes;
create policy "Users can update own research notes"
  on public.research_notes for update
  using (auth.uid()::text = user_id or current_user = 'service_role')
  with check (
    (auth.uid()::text = user_id or current_user = 'service_role')
    and exists (
      select 1 from public.research_projects p
      where p.id = research_notes.research_project_id
        and (auth.uid()::text = p.user_id or current_user = 'service_role')
    )
  );

-- Screener run history is owner-readable; allow owners to delete their own runs.
drop policy if exists "Users can delete own screener runs" on public.screener_runs;
create policy "Users can delete own screener runs"
  on public.screener_runs for delete
  using (auth.uid()::text = user_id or current_user = 'service_role');

grant select, insert, update, delete on public.alert_rules to authenticated, service_role;
grant select, insert, update, delete on public.alert_events to authenticated, service_role;
grant select, insert, update, delete on public.notifications to authenticated, service_role;
grant select on public.notification_deliveries to authenticated;
grant select, insert, update, delete on public.notification_deliveries to service_role;
grant select, insert, update, delete on public.user_alert_preferences to authenticated, service_role;
grant select, insert, update, delete on public.portfolios to authenticated, service_role;
grant select, insert, update, delete on public.portfolio_transactions to authenticated, service_role;
grant select, insert, update, delete on public.portfolio_snapshots to authenticated, service_role;
grant select, insert, delete on public.screener_runs to authenticated, service_role;
