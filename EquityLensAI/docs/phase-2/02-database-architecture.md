# Phase 2 — Database Architecture (Target Canonical Model)

**Status:** Stage 2 — DDL in `supabase/migrations/20261228120000_financial_data_foundation.sql` (apply on Supabase after RLS hardening)  
**Persistence stack:** Supabase PostgreSQL + PostgREST (`backend/src/db/postgrest.ts`)  
**ORM:** None (spec mentions Prisma; **ADR-001** recommends SQL migrations only — see [02-implementation-tracker.md](./02-implementation-tracker.md))

---

## 1. Design principles

1. **Evolve, do not replace:** Keep `market_instruments` and `market_daily_observations` operational during transition; add canonical tables and dual-write or migration scripts.
2. **UTC timestamps** on all `timestamptz` columns (existing migrations already use `timestamptz`).
3. **Decimal/numeric** for money and prices; **bigint** for volume (existing `market_daily_observations.volume`).
4. **Natural uniqueness** for observations: `(instrument_id, provider_id, exchange, observation_type, timeframe, source_timestamp)` or equivalent.
5. **No destructive drops** of tables used by production APIs (`financial_screener_metrics`, `news_items`, etc.).

---

## 2. Entity mapping: spec → today → target

| Spec entity | Current artifact | Gap | Target table(s) |
|---|---|---|---|
| **Instrument** | `market_instruments` (1 row per exchange+symbol) | No cross-exchange canonical `id`; sector as text not FK | `instruments` + link/migrate from `market_instruments` |
| **InstrumentListing** | Implicit `(exchange, symbol)` unique on master | No `series`, `validFrom`/`validTo`, BSE security code | `instrument_listings` |
| **Provider** | Hardcoded provider ids in code (`angel`, `yahoo`, …) | No DB registry, priority, encrypted secrets | `data_providers` (secrets via env only) |
| **MarketObservation** | `market_daily_observations` | Symbol-keyed not instrument-id; daily only; limited quality enum | `market_observations` (+ optional view on legacy table) |
| **FinancialStatement** | Yahoo runtime + optional screener ingest | Not normalized relational store | `financial_statements` |
| **FinancialMetric** | `financial_screener_metrics.metrics` JSONB | Not row-level metrics with provenance | `financial_metrics` |
| **CorporateAction** | `corporate_announcements` (news-like) | Not structured split/bonus/dividend ledger | `corporate_actions` |
| **DataSourceRecord** | `source` text fields | No payload reference or normalization version | `data_source_records` |
| **DataQualityCheck** | `quality_flag` on observations | No audit trail table | `data_quality_checks` |
| **IngestionJob** | `news_ingestion_runs` | Not generalized | `ingestion_jobs` |
| **CalculationVersion** | `calculation_versions` | **Implemented** | Keep as-is |

---

## 3. Proposed schema (high level)

### 3.1 `instruments`

```sql
-- Conceptual; final DDL in Stage 2 migration after review
create table public.instruments (
  id uuid primary key default gen_random_uuid(),
  isin text unique,  -- nullable; partial unique index where not null
  name text not null,
  company_name text not null,
  instrument_type text not null check (instrument_type in ('equity','index','etf','other')),
  sector_id uuid references public.sectors(id),
  industry_id uuid references public.industries(id),
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

**Sectors/industries:** Either normalize existing `sector`/`industry` text on `market_instruments` into lookup tables, or defer FKs to Phase 2b and keep text on instrument until classification ingest (WS3-10) lands.

### 3.2 `instrument_listings`

```sql
create table public.instrument_listings (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments(id),
  exchange text not null check (exchange in ('NSE','BSE')),
  trading_symbol text not null,
  security_code text,
  series text,
  listing_status text not null,
  valid_from date not null default current_date,
  valid_to date,
  unique (exchange, trading_symbol, coalesce(series, ''))
);
```

### 3.3 `data_providers`

```sql
create table public.data_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  provider_code text not null unique,
  provider_type text not null,
  base_url text,
  status text not null default 'active',
  priority int not null default 100,
  configuration jsonb not null default '{}'::jsonb,  -- NO secrets
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### 3.4 `market_observations`

Extends daily OHLCV with:

- `instrument_id` FK  
- `provider_id` FK  
- `observation_type` (`eod`, `intraday`, `quote_snapshot`)  
- `timeframe` (`1d`, `1m`, …)  
- `source_timestamp`, `ingested_at`  
- `quality_status` (spec enum: VERIFIED, VALIDATED, …)

**Migration strategy:** Create new table; backfill from `market_daily_observations` by resolving `instrument_listings`; keep legacy table read-only during cutover; update `observationRepository` to write new table first (dual-write period).

### 3.5 Provenance and jobs

- `data_source_records`: FK to provider, optional FKs to observation/statement/metric, `raw_payload_ref` (S3/storage path or jsonb under size cap), `normalization_version`.
- `data_quality_checks`: polymorphic `record_type` + `record_id` or dedicated FK columns.
- `ingestion_jobs`: `job_type`, `provider_id`, `status`, `attempt_count`, `payload jsonb`, lease fields for workers (`locked_at`, `locked_by`).

---

## 4. Indexes and constraints (checklist)

| Concern | Implementation |
|---|---|
| ISIN identity | Unique where not null; merge workflow manual review |
| Listing identity | Unique (exchange, trading_symbol, series) |
| Observation dedup | Unique natural key per §3.4 |
| Financial period | Unique (instrument_id, statement_type, consolidation, period_end) |
| Referential integrity | ON DELETE restrict on instruments with observations |

---

## 5. Migration safety

1. Apply new migration **after** `20261225100000_rls_ownership_hardening.sql` on staging.
2. Use `IF NOT EXISTS` / additive columns only in first financial-data migration.
3. Ship **backfill script** (`backend/scripts/backfill-instruments-canonical.ts`) as separate idempotent job, not in transaction with DDL.
4. Run `migrationInventory.test.ts` + new migration inventory entries in `backend/src/db/migrationInventory.ts`.

---

## 6. RLS policy pattern

Mirror existing market data:

- **Public read** on instruments, listings, observations, statements (market data).
- **Service role full access** for ingestion workers.
- **No user-owned rows** on canonical financial tables (unlike watchlists).

---

## 7. Related code touchpoints (Stage 2)

| Component | Change |
|---|---|
| `InstrumentRepository` | Resolve via `instrument_id`; maintain in-memory index during transition |
| `observationRepository` | Write `market_observations`; map quality to spec enum |
| `migrationInventory.ts` | Register new tables |
| `packages/shared` | Add `InstrumentId`, freshness types |

---

## 8. Open questions for sign-off

1. Retain US markets (`NASDAQ`, `NYSE`) in canonical model or India-only Phase 2 scope?
2. Store raw provider payloads in PostgreSQL `jsonb` vs object storage (size/cost)?
3. Dual-write duration for `market_daily_observations` vs single cutover?