-- Phase 2 Stage 2: Financial data intelligence foundation (canonical instruments, providers, provenance, jobs)
-- Additive only: does not drop or alter types on existing tables except optional FK column on market_instruments.

-- =============================================================================
-- 1. Data providers registry (no secrets in configuration jsonb)
-- =============================================================================
create table if not exists public.data_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  provider_code text not null,
  provider_type text not null check (provider_type in ('market', 'financial', 'news', 'exchange_feed', 'broker')),
  base_url text,
  status text not null default 'active' check (status in ('active', 'inactive', 'deprecated')),
  priority integer not null default 100 check (priority >= 0),
  configuration jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint data_providers_provider_code_unique unique (provider_code)
);

insert into public.data_providers (provider_code, name, provider_type, priority, configuration)
values
  ('angel_smartapi', 'Angel One SmartAPI', 'broker', 10, '{"capabilities":["stock_master","quotes","historical_prices"]}'::jsonb),
  ('yahoo_finance', 'Yahoo Finance', 'market', 50, '{"capabilities":["quotes","historical_prices","financial_statements"]}'::jsonb),
  ('nse_announcements', 'NSE Corporate Announcements', 'exchange_feed', 30, '{"capabilities":["corporate_announcements"]}'::jsonb),
  ('bse_announcements', 'BSE Corporate Announcements', 'exchange_feed', 40, '{"capabilities":["corporate_announcements"]}'::jsonb),
  ('google_news_rss', 'Google News RSS', 'news', 60, '{"capabilities":["news"]}'::jsonb)
on conflict (provider_code) do nothing;

-- =============================================================================
-- 2. Canonical instruments (one security identity; ISIN when available)
-- =============================================================================
create table if not exists public.instruments (
  id uuid primary key default gen_random_uuid(),
  isin text check (isin is null or char_length(isin) = 12),
  name text not null,
  company_name text not null,
  instrument_type text not null default 'equity'
    check (instrument_type in ('equity', 'index', 'etf', 'other')),
  sector text,
  industry text,
  status text not null default 'active' check (status in ('active', 'suspended', 'delisted', 'merged')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_instruments_isin_unique
  on public.instruments (isin) where isin is not null;

create index if not exists idx_instruments_status
  on public.instruments (status);

-- =============================================================================
-- 3. Exchange listings (NSE/BSE symbols linked to canonical instrument)
-- =============================================================================
create table if not exists public.instrument_listings (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments(id) on delete restrict,
  exchange text not null check (exchange in ('NSE', 'BSE', 'NASDAQ', 'NYSE')),
  trading_symbol text not null check (char_length(trim(trading_symbol)) between 1 and 30),
  security_code text,
  series text,
  listing_status text not null default 'listed'
    check (listing_status in ('listed', 'suspended', 'delisted')),
  valid_from date not null default current_date,
  valid_to date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_to is null or valid_to >= valid_from)
);

create unique index if not exists idx_instrument_listings_exchange_symbol_series
  on public.instrument_listings (exchange, trading_symbol, coalesce(series, ''));

create index if not exists idx_instrument_listings_instrument_id
  on public.instrument_listings (instrument_id);

-- Optional bridge from legacy market_instruments rows to canonical instruments
alter table public.market_instruments
  add column if not exists canonical_instrument_id uuid references public.instruments(id) on delete set null;

create index if not exists idx_market_instruments_canonical_instrument_id
  on public.market_instruments (canonical_instrument_id) where canonical_instrument_id is not null;

-- =============================================================================
-- 4. Market observations (instrument + provider keyed; parallel to market_daily_observations)
-- =============================================================================
create table if not exists public.market_observations (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments(id) on delete restrict,
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  exchange text not null check (exchange in ('NSE', 'BSE', 'NASDAQ', 'NYSE')),
  observation_type text not null check (observation_type in ('eod', 'intraday', 'quote_snapshot')),
  timeframe text not null default '1d',
  open numeric(14, 4) check (open is null or open > 0),
  high numeric(14, 4) check (high is null or high > 0),
  low numeric(14, 4) check (low is null or low > 0),
  close numeric(14, 4) check (close is null or close > 0),
  last_price numeric(14, 4) check (last_price is null or last_price > 0),
  volume bigint check (volume is null or volume >= 0),
  traded_value numeric(18, 2) check (traded_value is null or traded_value >= 0),
  source_timestamp timestamptz not null,
  ingested_at timestamptz not null default now(),
  currency text not null default 'INR',
  quality_status text not null default 'PENDING_VALIDATION'
    check (quality_status in (
      'VERIFIED', 'VALIDATED', 'PENDING_VALIDATION', 'WARNING',
      'REJECTED', 'STALE', 'CONFLICTED'
    )),
  constraint market_observations_natural_unique unique (
    instrument_id, provider_id, exchange, observation_type, timeframe, source_timestamp
  )
);

create index if not exists idx_market_observations_series
  on public.market_observations (instrument_id, source_timestamp desc);

-- =============================================================================
-- 5. Financial statements & metrics
-- =============================================================================
create table if not exists public.financial_statements (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments(id) on delete restrict,
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  statement_type text not null check (statement_type in ('balance_sheet', 'income_statement', 'cash_flow')),
  consolidation_type text not null check (consolidation_type in ('standalone', 'consolidated')),
  reporting_period text not null check (reporting_period in ('quarterly', 'annual')),
  financial_year text,
  period_start date,
  period_end date not null,
  publication_date date,
  currency text not null default 'INR',
  units text not null default 'millions',
  restatement_status text not null default 'original'
    check (restatement_status in ('original', 'restated', 'reclassified')),
  raw_payload jsonb,
  ingested_at timestamptz not null default now(),
  constraint financial_statements_period_unique unique (
    instrument_id, statement_type, consolidation_type, reporting_period, period_end
  )
);

create table if not exists public.financial_metrics (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments(id) on delete restrict,
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  metric_code text not null,
  metric_name text not null,
  value numeric(24, 6),
  unit text not null,
  reporting_period text not null check (reporting_period in ('quarterly', 'annual', 'ttm')),
  period_end date not null,
  consolidation_type text not null check (consolidation_type in ('standalone', 'consolidated')),
  calculation_version text references public.calculation_versions(version_id),
  source_statement_id uuid references public.financial_statements(id) on delete set null,
  ingested_at timestamptz not null default now(),
  constraint financial_metrics_natural_unique unique (
    instrument_id, metric_code, reporting_period, period_end, consolidation_type, provider_id
  )
);

create index if not exists idx_financial_metrics_instrument_period
  on public.financial_metrics (instrument_id, period_end desc);

-- =============================================================================
-- 6. Corporate actions (structured; distinct from announcement feed)
-- =============================================================================
create table if not exists public.corporate_actions (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments(id) on delete restrict,
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  action_type text not null check (action_type in (
    'dividend', 'stock_split', 'bonus', 'rights', 'buyback', 'other'
  )),
  announcement_date date,
  ex_date date,
  record_date date,
  effective_date date,
  ratio_numerator numeric(14, 6),
  ratio_denominator numeric(14, 6),
  amount_per_share numeric(14, 6),
  currency text default 'INR',
  external_reference text,
  ingested_at timestamptz not null default now(),
  constraint corporate_actions_provider_ref_unique unique (provider_id, external_reference)
);

create index if not exists idx_corporate_actions_instrument_dates
  on public.corporate_actions (instrument_id, ex_date desc nulls last);

-- =============================================================================
-- 7. Provenance, quality, ingestion jobs
-- =============================================================================
create table if not exists public.data_source_records (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  source_identifier text not null,
  source_timestamp timestamptz,
  ingested_at timestamptz not null default now(),
  raw_payload jsonb,
  raw_payload_ref text,
  normalization_version text not null default '1.0.0',
  instrument_id uuid references public.instruments(id) on delete set null,
  ingestion_job_id uuid,
  related_entity_type text check (related_entity_type in (
    'market_observation', 'financial_statement', 'financial_metric', 'corporate_action', 'instrument_listing'
  )),
  related_entity_id uuid,
  constraint data_source_records_provider_source_unique unique (provider_id, source_identifier)
);

create table if not exists public.data_quality_checks (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid references public.data_providers(id) on delete set null,
  validation_type text not null,
  validation_status text not null check (validation_status in ('passed', 'failed', 'warning', 'skipped')),
  severity text not null check (severity in ('info', 'low', 'medium', 'high', 'critical')),
  validation_result jsonb not null default '{}'::jsonb,
  error_details text,
  related_entity_type text,
  related_entity_id uuid,
  executed_at timestamptz not null default now()
);

create index if not exists idx_data_quality_checks_entity
  on public.data_quality_checks (related_entity_type, related_entity_id);

create table if not exists public.ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  job_type text not null,
  provider_id uuid references public.data_providers(id) on delete set null,
  instrument_id uuid references public.instruments(id) on delete set null,
  status text not null default 'pending' check (status in (
    'pending', 'running', 'completed', 'failed', 'cancelled'
  )),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  max_attempts integer not null default 5 check (max_attempts >= 1),
  payload jsonb not null default '{}'::jsonb,
  error_details text,
  execution_metadata jsonb not null default '{}'::jsonb,
  locked_at timestamptz,
  locked_by text,
  scheduled_for timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ingestion_jobs_status_scheduled
  on public.ingestion_jobs (status, scheduled_for nulls last);

alter table public.data_source_records
  add constraint data_source_records_ingestion_job_fk
  foreign key (ingestion_job_id) references public.ingestion_jobs(id) on delete set null;

-- =============================================================================
-- 8. Row-level security
-- =============================================================================
alter table public.data_providers enable row level security;
alter table public.instruments enable row level security;
alter table public.instrument_listings enable row level security;
alter table public.market_observations enable row level security;
alter table public.financial_statements enable row level security;
alter table public.financial_metrics enable row level security;
alter table public.corporate_actions enable row level security;
alter table public.data_source_records enable row level security;
alter table public.data_quality_checks enable row level security;
alter table public.ingestion_jobs enable row level security;

-- Public read: market & financial canonical data
create policy "Allow public read access to data providers"
  on public.data_providers for select using (true);

create policy "Allow service role management of data providers"
  on public.data_providers for all using (current_user = 'service_role');

create policy "Allow public read access to instruments"
  on public.instruments for select using (true);

create policy "Allow service role management of instruments"
  on public.instruments for all using (current_user = 'service_role');

create policy "Allow public read access to instrument listings"
  on public.instrument_listings for select using (true);

create policy "Allow service role management of instrument listings"
  on public.instrument_listings for all using (current_user = 'service_role');

create policy "Allow public read access to market observations"
  on public.market_observations for select using (true);

create policy "Allow service role management of market observations"
  on public.market_observations for all using (current_user = 'service_role');

create policy "Allow public read access to financial statements"
  on public.financial_statements for select using (true);

create policy "Allow service role management of financial statements"
  on public.financial_statements for all using (current_user = 'service_role');

create policy "Allow public read access to financial metrics"
  on public.financial_metrics for select using (true);

create policy "Allow service role management of financial metrics"
  on public.financial_metrics for all using (current_user = 'service_role');

create policy "Allow public read access to corporate actions"
  on public.corporate_actions for select using (true);

create policy "Allow service role management of corporate actions"
  on public.corporate_actions for all using (current_user = 'service_role');

-- Provenance & ops: service role only (no public raw payload exposure)
create policy "Allow service role access to data source records"
  on public.data_source_records for all using (current_user = 'service_role');

create policy "Allow service role access to data quality checks"
  on public.data_quality_checks for all using (current_user = 'service_role');

create policy "Allow service role access to ingestion jobs"
  on public.ingestion_jobs for all using (current_user = 'service_role');

grant select on public.data_providers to anon, authenticated;
grant select on public.instruments to anon, authenticated;
grant select on public.instrument_listings to anon, authenticated;
grant select on public.market_observations to anon, authenticated;
grant select on public.financial_statements to anon, authenticated;
grant select on public.financial_metrics to anon, authenticated;
grant select on public.corporate_actions to anon, authenticated;

grant all on public.data_providers to service_role;
grant all on public.instruments to service_role;
grant all on public.instrument_listings to service_role;
grant all on public.market_observations to service_role;
grant all on public.financial_statements to service_role;
grant all on public.financial_metrics to service_role;
grant all on public.corporate_actions to service_role;
grant all on public.data_source_records to service_role;
grant all on public.data_quality_checks to service_role;
grant all on public.ingestion_jobs to service_role;