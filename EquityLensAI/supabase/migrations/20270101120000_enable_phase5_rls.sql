-- Additive hardening: enable RLS on Phase 5 tables that already have policies.
-- Apply after 20261231120000_phase5_portfolio_market_intelligence.sql.
-- Safe to re-apply. Does not drop tables or rewrite existing data.

alter table public.dividend_events enable row level security;
alter table public.investment_events enable row level security;
alter table public.tax_rule_versions enable row level security;
alter table public.alert_execution_runs enable row level security;

drop policy if exists "dividend_events_read" on public.dividend_events;
create policy "dividend_events_read" on public.dividend_events for select using (true);

drop policy if exists "investment_events_read" on public.investment_events;
create policy "investment_events_read" on public.investment_events for select using (true);

drop policy if exists "tax_rule_versions_read" on public.tax_rule_versions;
create policy "tax_rule_versions_read" on public.tax_rule_versions for select using (true);

-- alert_execution_runs is service-role only; no public policies.
