-- Phase 5: Portfolio & Market Intelligence

-- ─── Portfolio extensions ─────────────────────────────────────────────────────
alter table public.portfolio_transactions
  add column if not exists broker_account_id uuid,
  add column if not exists instrument_kind text not null default 'equity'
    check (instrument_kind in ('equity', 'etf', 'mutual_fund', 'cash', 'other')),
  add column if not exists transaction_source text not null default 'manual'
    check (transaction_source in ('manual', 'import', 'broker_feed')),
  add column if not exists metadata jsonb not null default '{}'::jsonb;

create index if not exists portfolio_transactions_broker_idx
  on public.portfolio_transactions (portfolio_id, broker_account_id);

-- ─── Broker accounts ──────────────────────────────────────────────────────────
create table if not exists public.broker_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  broker_name text not null check (length(trim(broker_name)) > 0 and length(broker_name) <= 120),
  account_label text check (account_label is null or length(account_label) <= 120),
  account_number_masked text check (account_number_masked is null or length(account_number_masked) <= 32),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint broker_accounts_portfolio_name_unique unique (portfolio_id, broker_name, account_label)
);

create index if not exists broker_accounts_user_portfolio_idx
  on public.broker_accounts (user_id, portfolio_id);

alter table public.portfolio_transactions
  drop constraint if exists portfolio_transactions_broker_account_id_fkey;
alter table public.portfolio_transactions
  add constraint portfolio_transactions_broker_account_id_fkey
  foreign key (broker_account_id) references public.broker_accounts(id) on delete set null;

-- ─── Dividend events & receipts ─────────────────────────────────────────────────
create table if not exists public.dividend_events (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid references public.instruments(id) on delete set null,
  symbol text not null,
  exchange text not null check (exchange in ('NSE', 'BSE', 'US')),
  status text not null default 'announced'
    check (status in ('announced', 'ex_dividend', 'payable', 'received', 'cancelled')),
  dividend_per_share numeric(14, 6),
  ex_date date,
  record_date date,
  payment_date date,
  currency text not null default 'INR',
  source_provider text not null,
  source_reference text,
  ingested_at timestamptz not null default now(),
  constraint dividend_events_source_ref_unique unique (source_provider, source_reference)
);

create index if not exists dividend_events_symbol_dates_idx
  on public.dividend_events (symbol, exchange, ex_date desc nulls last);

create table if not exists public.dividend_receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  transaction_id uuid references public.portfolio_transactions(id) on delete set null,
  dividend_event_id uuid references public.dividend_events(id) on delete set null,
  symbol text not null,
  exchange text not null,
  quantity_eligible numeric(14, 6) not null default 0,
  amount_received numeric(14, 6) not null default 0,
  received_date date not null,
  currency text not null default 'INR',
  created_at timestamptz not null default now()
);

create index if not exists dividend_receipts_portfolio_idx
  on public.dividend_receipts (portfolio_id, received_date desc);

-- ─── Indian tax lots & rules ──────────────────────────────────────────────────
create table if not exists public.tax_rule_versions (
  id uuid primary key default gen_random_uuid(),
  version_code text not null unique,
  effective_from date not null,
  effective_to date,
  rules jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.tax_lots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  transaction_id uuid references public.portfolio_transactions(id) on delete set null,
  symbol text not null,
  exchange text not null,
  instrument_kind text not null default 'equity',
  acquisition_date date not null,
  quantity_remaining numeric(14, 6) not null,
  quantity_original numeric(14, 6) not null,
  cost_basis_per_unit numeric(14, 6) not null,
  total_cost_basis numeric(14, 6) not null,
  tax_classification text,
  corporate_action_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tax_lots_portfolio_symbol_idx
  on public.tax_lots (portfolio_id, symbol, acquisition_date asc);

create table if not exists public.tax_calculations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  financial_year text not null,
  rule_version_id uuid references public.tax_rule_versions(id),
  status text not null default 'preliminary'
    check (status in ('preliminary', 'complete', 'failed', 'incomplete')),
  summary jsonb not null default '{}'::jsonb,
  validation_issues jsonb not null default '[]'::jsonb,
  calculated_at timestamptz not null default now()
);

-- ─── Investment calendar ──────────────────────────────────────────────────────
create table if not exists public.investment_events (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid references public.instruments(id) on delete set null,
  symbol text not null,
  exchange text not null check (exchange in ('NSE', 'BSE', 'US')),
  event_type text not null check (event_type in (
    'earnings', 'quarterly_results', 'dividend', 'bonus_issue', 'stock_split',
    'rights_issue', 'buyback', 'merger', 'demerger', 'agm', 'egm',
    'record_date', 'ex_date', 'other'
  )),
  title text not null,
  description text,
  event_date date not null,
  event_date_confirmed boolean not null default true,
  event_status text not null default 'scheduled'
    check (event_status in ('scheduled', 'completed', 'cancelled', 'estimated')),
  source_provider text not null,
  source_reference text,
  verification_status text not null default 'unverified'
    check (verification_status in ('verified', 'unverified', 'provider')),
  timezone text not null default 'Asia/Kolkata',
  ingested_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint investment_events_dedup unique (source_provider, source_reference)
);

create index if not exists investment_events_date_type_idx
  on public.investment_events (event_date, event_type);

create table if not exists public.event_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  symbol text not null,
  exchange text not null,
  event_types text[] not null default '{}',
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  constraint event_subscriptions_user_symbol_unique unique (user_id, symbol, exchange)
);

create table if not exists public.event_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  event_id uuid not null references public.investment_events(id) on delete cascade,
  remind_at timestamptz not null,
  delivered boolean not null default false,
  created_at timestamptz not null default now()
);

-- ─── Portfolio import batches ─────────────────────────────────────────────────
create table if not exists public.portfolio_import_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  broker_account_id uuid references public.broker_accounts(id) on delete set null,
  status text not null default 'preview'
    check (status in ('preview', 'committed', 'failed', 'reconciled')),
  file_name text,
  total_rows integer not null default 0,
  valid_rows integer not null default 0,
  reconciliation jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ─── Alert execution durability ─────────────────────────────────────────────
create table if not exists public.alert_execution_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  rules_evaluated integer not null default 0,
  events_triggered integer not null default 0,
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  error_message text
);

alter table public.alert_rules
  drop constraint if exists alert_rules_alert_type_check;
alter table public.alert_rules
  add constraint alert_rules_alert_type_check
  check (alert_type in (
    'price', 'percentage_change', 'volume', 'financial_metric',
    'announcement', 'news', 'corporate_event', 'watchlist_metric'
  ));

alter table public.alert_events
  drop constraint if exists alert_events_alert_type_check;
alter table public.alert_events
  add constraint alert_events_alert_type_check
  check (alert_type in (
    'price', 'percentage_change', 'volume', 'financial_metric',
    'announcement', 'news', 'corporate_event', 'watchlist_metric'
  ));

alter table public.notifications
  drop constraint if exists notifications_category_check;
alter table public.notifications
  add constraint notifications_category_check
  check (category in (
    'price_alert', 'percentage_alert', 'volume_alert', 'financial_alert',
    'announcement_alert', 'news_alert', 'corporate_event_alert',
    'watchlist_alert', 'system'
  ));

alter table public.notification_deliveries
  drop constraint if exists notification_deliveries_channel_check;
alter table public.notification_deliveries
  add constraint notification_deliveries_channel_check
  check (channel in ('in_app', 'email', 'push'));

-- RLS (user-owned tables)
alter table public.broker_accounts enable row level security;
alter table public.dividend_receipts enable row level security;
alter table public.tax_lots enable row level security;
alter table public.tax_calculations enable row level security;
alter table public.event_subscriptions enable row level security;
alter table public.event_reminders enable row level security;
alter table public.portfolio_import_batches enable row level security;
alter table public.dividend_events enable row level security;
alter table public.investment_events enable row level security;
alter table public.tax_rule_versions enable row level security;
alter table public.alert_execution_runs enable row level security;

create policy "broker_accounts_owner" on public.broker_accounts for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "dividend_receipts_owner" on public.dividend_receipts for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "tax_lots_owner" on public.tax_lots for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "tax_calculations_owner" on public.tax_calculations for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "event_subscriptions_owner" on public.event_subscriptions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "event_reminders_owner" on public.event_reminders for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "portfolio_import_batches_owner" on public.portfolio_import_batches for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "dividend_events_read" on public.dividend_events for select using (true);
create policy "investment_events_read" on public.investment_events for select using (true);
create policy "tax_rule_versions_read" on public.tax_rule_versions for select using (true);