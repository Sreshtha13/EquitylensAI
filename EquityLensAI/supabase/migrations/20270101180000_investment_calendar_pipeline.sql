-- Investment calendar pipeline: board meetings, source links, and lookup indexes.
-- Additive and safe to re-apply.

alter table public.investment_events
  add column if not exists source_url text;

alter table public.investment_events
  drop constraint if exists investment_events_event_type_check;

alter table public.investment_events
  add constraint investment_events_event_type_check
  check (event_type in (
    'earnings', 'quarterly_results', 'dividend', 'bonus_issue', 'stock_split',
    'rights_issue', 'buyback', 'merger', 'demerger', 'agm', 'egm',
    'board_meeting', 'record_date', 'ex_date', 'other'
  ));

create index if not exists investment_events_source_idx
  on public.investment_events (source_provider, source_reference);

create index if not exists investment_events_symbol_date_idx
  on public.investment_events (symbol, exchange, event_date);
