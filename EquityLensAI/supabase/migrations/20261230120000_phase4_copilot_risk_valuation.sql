-- Phase 4: Copilot sessions, documents, red flags, and valuation studio.

create table if not exists public.research_sessions (
  id uuid primary key,
  user_id text not null,
  symbol text not null,
  exchange text not null,
  title text not null,
  research_project_id uuid references public.research_projects(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_research_sessions_user_updated
  on public.research_sessions (user_id, updated_at desc);

create table if not exists public.research_messages (
  id uuid primary key,
  session_id uuid not null references public.research_sessions(id) on delete cascade,
  user_id text not null,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  intent text,
  model text,
  model_version text,
  prompt text,
  token_usage jsonb,
  evidence_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_research_messages_session_created
  on public.research_messages (session_id, created_at asc);

create table if not exists public.research_evidence (
  id uuid primary key,
  session_id uuid not null references public.research_sessions(id) on delete cascade,
  message_id uuid not null references public.research_messages(id) on delete cascade,
  user_id text not null,
  evidence_key text not null,
  evidence_type text not null,
  metric text,
  value jsonb,
  unit text,
  period text,
  source text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_research_evidence_session
  on public.research_evidence (session_id, created_at desc);

create table if not exists public.ai_usage_logs (
  id uuid primary key,
  user_id text,
  session_id uuid references public.research_sessions(id) on delete set null,
  route text not null,
  model text,
  model_version text,
  success boolean not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  duration_ms integer not null default 0,
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_logs_created
  on public.ai_usage_logs (created_at desc);

create table if not exists public.document_uploads (
  id uuid primary key,
  user_id text not null,
  symbol text,
  exchange text,
  original_filename text not null,
  mime_type text not null,
  byte_size integer not null,
  storage_path text not null,
  status text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_document_uploads_user
  on public.document_uploads (user_id, created_at desc);

create table if not exists public.document_extractions (
  id uuid primary key,
  document_id uuid not null references public.document_uploads(id) on delete cascade,
  user_id text not null,
  extracted_text text,
  page_count integer,
  identified_company text,
  identified_fiscal_year text,
  identified_period text,
  identification_status text not null,
  tables_status text not null,
  analysis jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.red_flag_evaluations (
  id uuid primary key,
  symbol text not null,
  exchange text not null,
  rule_version text not null,
  evaluated_at timestamptz not null default now(),
  inputs jsonb not null default '{}'::jsonb
);

create index if not exists idx_red_flag_evaluations_symbol
  on public.red_flag_evaluations (symbol, exchange, evaluated_at desc);

create table if not exists public.red_flags (
  id uuid primary key,
  evaluation_id uuid references public.red_flag_evaluations(id) on delete set null,
  symbol text not null,
  exchange text not null,
  rule_id text not null,
  rule_version text not null,
  period text,
  severity text not null,
  status text not null,
  title text not null,
  explanation text not null,
  inputs jsonb not null default '{}'::jsonb,
  evidence jsonb not null default '[]'::jsonb,
  first_detected_at timestamptz not null default now(),
  last_evaluated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create unique index if not exists idx_red_flags_dedupe_active
  on public.red_flags (symbol, exchange, rule_id, coalesce(period, ''))
  where status = 'active';

create index if not exists idx_red_flags_company
  on public.red_flags (symbol, exchange, last_evaluated_at desc);

create table if not exists public.valuation_models (
  id uuid primary key,
  user_id text not null,
  symbol text not null,
  exchange text not null,
  name text not null,
  method text not null,
  engine_version text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_valuation_models_user
  on public.valuation_models (user_id, updated_at desc);

create table if not exists public.valuation_assumptions (
  id uuid primary key,
  model_id uuid not null references public.valuation_models(id) on delete cascade,
  user_id text not null,
  scenario_key text not null default 'base',
  source text not null,
  assumptions jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.valuation_scenarios (
  id uuid primary key,
  model_id uuid not null references public.valuation_models(id) on delete cascade,
  user_id text not null,
  scenario_key text not null,
  label text not null,
  assumptions jsonb not null default '{}'::jsonb,
  result jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.valuation_input_snapshots (
  id uuid primary key,
  model_id uuid not null references public.valuation_models(id) on delete cascade,
  user_id text not null,
  engine_version text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.valuation_results (
  id uuid primary key,
  model_id uuid not null references public.valuation_models(id) on delete cascade,
  snapshot_id uuid not null references public.valuation_input_snapshots(id) on delete cascade,
  user_id text not null,
  method text not null,
  engine_version text not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.research_sessions enable row level security;
alter table public.research_messages enable row level security;
alter table public.research_evidence enable row level security;
alter table public.ai_usage_logs enable row level security;
alter table public.document_uploads enable row level security;
alter table public.document_extractions enable row level security;
alter table public.red_flag_evaluations enable row level security;
alter table public.red_flags enable row level security;
alter table public.valuation_models enable row level security;
alter table public.valuation_assumptions enable row level security;
alter table public.valuation_scenarios enable row level security;
alter table public.valuation_input_snapshots enable row level security;
alter table public.valuation_results enable row level security;

create policy "Users can view own research sessions"
  on public.research_sessions for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own research sessions"
  on public.research_sessions for insert
  with check (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can update own research sessions"
  on public.research_sessions for update
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can delete own research sessions"
  on public.research_sessions for delete
  using (auth.uid()::text = user_id or current_user = 'service_role');

create policy "Users can view own research messages"
  on public.research_messages for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own research messages"
  on public.research_messages for insert
  with check (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can delete own research messages"
  on public.research_messages for delete
  using (auth.uid()::text = user_id or current_user = 'service_role');

create policy "Users can view own research evidence"
  on public.research_evidence for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own research evidence"
  on public.research_evidence for insert
  with check (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can delete own research evidence"
  on public.research_evidence for delete
  using (auth.uid()::text = user_id or current_user = 'service_role');

create policy "Users can view own ai usage logs"
  on public.ai_usage_logs for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own ai usage logs"
  on public.ai_usage_logs for insert
  with check (user_id is null or auth.uid()::text = user_id or current_user = 'service_role');

create policy "Users can view own document uploads"
  on public.document_uploads for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own document uploads"
  on public.document_uploads for insert
  with check (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can update own document uploads"
  on public.document_uploads for update
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can delete own document uploads"
  on public.document_uploads for delete
  using (auth.uid()::text = user_id or current_user = 'service_role');

create policy "Users can view own document extractions"
  on public.document_extractions for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own document extractions"
  on public.document_extractions for insert
  with check (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can update own document extractions"
  on public.document_extractions for update
  using (auth.uid()::text = user_id or current_user = 'service_role');

create policy "Service role can read red flag evaluations"
  on public.red_flag_evaluations for select
  using (current_user = 'service_role');
create policy "Service role can write red flag evaluations"
  on public.red_flag_evaluations for insert
  with check (current_user = 'service_role');

create policy "Service role can read red flags"
  on public.red_flags for select
  using (current_user = 'service_role');
create policy "Service role can insert red flags"
  on public.red_flags for insert
  with check (current_user = 'service_role');
create policy "Service role can update red flags"
  on public.red_flags for update
  using (current_user = 'service_role');

create policy "Users can view own valuation models"
  on public.valuation_models for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own valuation models"
  on public.valuation_models for insert
  with check (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can update own valuation models"
  on public.valuation_models for update
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can delete own valuation models"
  on public.valuation_models for delete
  using (auth.uid()::text = user_id or current_user = 'service_role');

create policy "Users can view own valuation assumptions"
  on public.valuation_assumptions for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own valuation assumptions"
  on public.valuation_assumptions for insert
  with check (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can update own valuation assumptions"
  on public.valuation_assumptions for update
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can delete own valuation assumptions"
  on public.valuation_assumptions for delete
  using (auth.uid()::text = user_id or current_user = 'service_role');

create policy "Users can view own valuation scenarios"
  on public.valuation_scenarios for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own valuation scenarios"
  on public.valuation_scenarios for insert
  with check (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can update own valuation scenarios"
  on public.valuation_scenarios for update
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can delete own valuation scenarios"
  on public.valuation_scenarios for delete
  using (auth.uid()::text = user_id or current_user = 'service_role');

create policy "Users can view own valuation snapshots"
  on public.valuation_input_snapshots for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own valuation snapshots"
  on public.valuation_input_snapshots for insert
  with check (auth.uid()::text = user_id or current_user = 'service_role');

create policy "Users can view own valuation results"
  on public.valuation_results for select
  using (auth.uid()::text = user_id or current_user = 'service_role');
create policy "Users can create own valuation results"
  on public.valuation_results for insert
  with check (auth.uid()::text = user_id or current_user = 'service_role');

grant select, insert, update, delete on public.research_sessions to authenticated, service_role;
grant select, insert, delete on public.research_messages to authenticated, service_role;
grant select, insert, delete on public.research_evidence to authenticated, service_role;
grant select, insert on public.ai_usage_logs to authenticated, service_role;
grant select, insert, update, delete on public.document_uploads to authenticated, service_role;
grant select, insert, update on public.document_extractions to authenticated, service_role;
grant select, insert, update on public.red_flag_evaluations to service_role;
grant select, insert, update on public.red_flags to service_role;
grant select, insert, update, delete on public.valuation_models to authenticated, service_role;
grant select, insert, update, delete on public.valuation_assumptions to authenticated, service_role;
grant select, insert, update, delete on public.valuation_scenarios to authenticated, service_role;
grant select, insert on public.valuation_input_snapshots to authenticated, service_role;
grant select, insert on public.valuation_results to authenticated, service_role;
