# EquityLensAI — Data Provenance Report

**Date:** 2026-12-30  
**Requirement:** every financial observation should trace provider, source record, observation timestamp, ingestion timestamp, instrument identity, normalization status, and quality status.

**Live fact:** `data_source_records` has **0** rows. Provenance is partial and mostly API-ephemeral.

---

## 1. Required dimensions vs actual

| Domain | Provider | Source record | Observation time | Ingestion time | Instrument identity | Normalization status | Quality status |
|---|---|---|---|---|---|---|---|
| Live quote API | `source` | missing | `observedAt` | `retrievedAt` | symbol/exchange; canonical adds id | missing | freshness flags unreliable |
| Legacy EOD `market_daily_observations` | `source` | missing | `trading_date` | `ingested_at` | symbol/exchange only | missing | `quality_flag` |
| Canonical EOD `market_observations` | `provider_id` | job-level intended | `source_timestamp` | `ingested_at` | `instrument_id` | missing | `quality_status` | **0 rows live** |
| Financial statements DB | `provider_id` | ingest intended | `period_end`; `publication_date` unused | `ingested_at` | `instrument_id` | missing | missing | **0 rows live** |
| Financial analysis API | `source` | missing | period end | `retrievedAt` | symbol | missing | `isStale` |
| Screener metrics | `source` | missing | `period_end_date` | `retrieved_at` | symbol/exchange | missing | `is_stale` |
| News | text `provider_id` | content hash | `published_at` | `retrieved_at` | association symbols | missing | feed `isStale` hardcoded false |
| Announcements | text `provider_id` | content hash | `published_at` | `retrieved_at` | symbol/exchange | missing | missing |
| Structured CA | `provider_id` | `external_reference` | date columns | `ingested_at` | `instrument_id` | missing | missing | **0 rows live** |
| `data_source_records` | FK | `source_identifier` | `source_timestamp` | `ingested_at` | optional | `normalization_version` only | n/a | **0 rows live** |
| `data_quality_checks` | optional FK | n/a | n/a | `executed_at` | often null related id | n/a | `validation_status` | 10 rows live |

There is **no** `normalization_status` column in the schema. The closest field is `data_source_records.normalization_version`.

---

## 2. Live quote provenance (RELIANCE NSE)

```text
source: angel
observedAt: 2026-12-29T10:38:12.000Z
retrievedAt: 2026-12-29T19:08:27.074Z
freshness: live
isStale: false
currency: INR
```

Provider, observation time, and retrieval time are present. The quote is not persisted. Freshness labels contradict the timestamps (cash session already closed). Canonical quote adds `instrumentId` and `reconciliationStatus: VERIFIED`. Freshness API leaves `sourceProviderCode` null.

BSE quote request returned Yahoo, `exchange: NSE`, `freshness: delayed` — provenance and identity both wrong for the requested listing.

---

## 3. Live OHLCV provenance (RELIANCE NSE)

| Field | Live |
|---|---|
| Store used by `/stocks/.../history` | `market_daily_observations` (`source: canonical_db` in API means this table) |
| Rows | 23 |
| Date range | 2026-10-27 → 2026-12-23 |
| Sample source | `angel` |
| `adjustment_status` | `split_adjusted` |
| `quality_flag` | `verified` |
| Currency | INR |
| Canonical `market_observations` for this instrument | **0** |

Observation date and ingest metadata exist on the legacy table. Instrument UUID is absent. Adjustment status claims split-adjusted without a corporate-action calculation. Canonical observation provenance cannot be audited because the table is empty.

History completeness: 23 sessions from late October to 23 December is short of a continuous NSE calendar, and the latest stored session is 23 December while the audit date is 30 December.

`/instruments/:id/historical-prices` also returned 19 candles in the default window, with `adjustedClose` populated on the API payload even though canonical DB observations are empty — that series is not coming from `market_observations`.

---

## 4. Live financial provenance

Analysis API: `source` + `retrievedAt` + `isStale: false` at 2026-12-29T19:11:35Z. No filing id, no `publication_date`, no `instrument_id` on the legacy financial routes.

DB statements/metrics: empty, so persisted financial provenance cannot be sampled.

Screener RELIANCE: `source: yahoo-financial`, `retrieved_at: 2026-10-21`, `is_stale: false`. Provider and retrieve time exist; staleness is wrong; no source-record row.

Freshness API for canonical RELIANCE:

- `live_quote`: current (uses fetch time)
- `market_observations`: missing
- `financial_statements`: missing (`yahoo_finance`)

User-visible financials can be current while provenance/freshness says missing.

---

## 5. Quality records

Live `data_quality_checks` sample:

- `validation_type`: `provider_reconciliation`
- `validation_status`: `passed`
- `providerCodeA`: `angel_one` (registry code is `angel_smartapi`)
- `related_entity_id`: null
- prices 1221 vs 1221

Reconciliation ran, but checks are not linked to an observation or instrument row. Provider codes are inconsistent with `data_providers`.

---

## 6. Findings

### P0

1. `data_source_records` empty — ingest provenance not stored on the configured target.  
2. Quote freshness labels contradict `observedAt` / `retrievedAt`.  
3. Canonical observation and statement stores empty, so required persisted provenance is absent for those domains.

### P1

4. Legacy EOD lacks `instrument_id`.  
5. `adjustment_status: split_adjusted` without adjustment evidence.  
6. Freshness API reports missing datasets that product APIs still serve from other stores.  
7. Screener `is_stale: false` on October retrieves.  
8. Quality checks not linked to entities; provider code `angel_one` ≠ `angel_smartapi`.  
9. No normalization status field.

### P2

10. News/announcements use text provider ids, not `data_providers` FKs.  
11. Quote snapshots (`observation_type: quote_snapshot`) unused.  
12. Docs use `asOf`/`fetchedAt`; API uses `observedAt`/`retrievedAt`.

---

## 7. Remediation

1. Write `data_source_records` for history, statements, quotes, news, and announcements.  
2. Persist quotes or stop implying stored quote provenance.  
3. Attach `instrument_id` to daily bars or document symbol identity as the legacy key.  
4. Set `adjustment_status` to `unadjusted` unless a versioned adjustment ran.  
5. Point freshness at the store that served the user, and include provider code + quality.  
6. Mark screener rows stale from `retrieved_at`.  
7. Add `normalization_status` or reuse `normalization_version` on fact tables.  
8. Link quality checks to `related_entity_id`.

Until those exist, financial observations are **not** fully traceable.
