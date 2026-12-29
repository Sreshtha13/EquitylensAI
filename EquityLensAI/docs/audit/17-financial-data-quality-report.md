# EquityLensAI — Financial Data Quality Report

**Date:** 2026-12-30  
**Companion:** [16-database-integrity-audit.md](./16-database-integrity-audit.md)

Live samples are from the configured API (`localhost:4000`) and read-only PostgREST. Missing values are reported as missing. They are not treated as zero.

---

## 1. Persistence vs runtime

| Store | Live rows | Used by product APIs? |
|---|---:|---|
| `financial_statements` | 0 | No. `/financial/:symbol/analysis` uses Yahoo + memory cache |
| `financial_metrics` | 0 | Optional merge on `/instruments/:id/metrics`; empty |
| `financial_screener_metrics` | 858 | Yes, screener RPC |
| Freshness `financial_statements` | missing | Measures ingest table, not Yahoo cache |

Canonical ingestion (`FINANCIAL_STATEMENT_SYNC`) writes **income statements only**, always `consolidation_type: consolidated`, `units: actual`. Balance sheet and cash flow are never persisted. The job producer is unused by controllers, the worker is off by default, and `ingestion_jobs` is empty.

---

## 2. Statement coverage (live RELIANCE)

`GET /api/v1/financial/RELIANCE/statements?periods=4` returned 4 annual income, 4 balance sheet, and 4 cash-flow periods. Currency INR. Scope `unverified`.

`GET /api/v1/financial/RELIANCE/statements?period=quarterly` **ignored** `period` and still returned annual rows. Quarterly data is on `/analysis?period=quarterly` as `quarterlyHistory`.

| Series | Live observation |
|---|---|
| Annual periods | 4 (FY end 2026-03-31 back to 2023-03-31) |
| Quarterly periods | 7 aligned rows |
| Latest annual revenue | `10572190000000` INR |
| Latest annual net income | `807750000000` |
| Latest annual `totalDebt` | **null** (missing, not zero) |
| Latest annual cash | `1373270000000` |
| Latest annual OCF / FCF | present |
| Standalone vs consolidated | Provider cannot distinguish; API says unverified |

Quarterly RELIANCE:

| Period end | Revenue | Net income | Total debt |
|---|---|---|---|
| 2026-09-30 | 3306010000000 | 255480000000 | missing |
| 2026-06-30 | 3094680000000 | 209460000000 | missing |
| 2026-03-31 | 2940590000000 | 169710000000 | missing |
| 2025-12-31 | 2649050000000 | 186450000000 | missing |
| 2025-09-30 | **missing** | **missing** | missing |
| 2025-06-30 | 2436320000000 | 269940000000 | missing |
| 2025-03-31 | **missing** | **missing** | missing |

Two quarterly periods have missing income figures. They were not coerced to zero in the API payload.

---

## 3. Missing vs zero

**Policy (calculation_versions 1.0.0):** propagate null; never fabricate zero.

**Mostly followed:**

- Yahoo mapper `n()` keeps `0` and maps missing to `null`.
- `safeDiv` returns null if numerator/denominator missing or denominator 0.
- Screener SQL treats null metrics as non-matching.
- Live annual `totalDebt` is null.

**Violations:**

| Location | Behavior | Risk |
|---|---|---|
| `ratioCalculators.ts` leverage | `(ltDebt ?? 0) + (stDebt ?? 0)` if either side present | Partial debt treated as complete |
| `ratioCalculators.ts` EV | `longTermDebt ?? 0`, `shortTermDebt ?? 0`, `cash ?? 0` | Missing limbs become zero |
| Live RELIANCE | `totalDebt` null but `debtToEquity` **0.4076** and EV `18555519779562` | Ratios computed from coerced zeros |
| Observation upsert | `volume ?? 0` | Missing volume stored as zero |

Recommended fix: if any debt limb is null, `totalDebt` and dependent ratios stay null. Same for EV cash/debt. Keep genuine reported zeros.

---

## 4. Units, currency, scope

| Topic | Finding |
|---|---|
| API units | Raw currency units (not millions, not crores). UI formatting is separate. |
| DB default units | `financial_statements.units` default `millions`; ingest writes `actual` |
| Metric unit column | Ingest stores **currency code** in `financial_metrics.unit` |
| Currency | RELIANCE statements INR. Compare TCS/INFY previously mixed INR/USD with warnings |
| Listing vs statement currency | Analysis nulls market-cap metrics when currencies diverge |
| Consolidation | Request `scope=standalone` still returns `unverified` |

---

## 5. Restatements and revisions

`restatement_status` exists and defaults to `original`. No code sets `restated` or `reclassified`. Upserts overwrite the natural key. There is no statement version history. Screener PK `(symbol, exchange, period_type)` also overwrites prior `period_end_date`.

Live screener RELIANCE rows: annual `period_end_date` 2026-03-31, TTM 2026-06-30, `retrieved_at` **2026-10-21**, `is_stale: false`. That snapshot is more than two months old and not marked stale.

---

## 6. Quality checks: exist vs missing

| Check | Status | Evidence |
|---|---|---|
| Duplicate OHLCV | Unique constraints exist | Daily unique `(exchange, symbol, trading_date)` |
| Duplicate detection service | Defined, **never called** | `duplicate-detection.service.ts` |
| Missing financial periods | Runtime align skips periods without balance sheet | Live quarterly still includes rows with null income |
| Invalid OHLC | DB checks + validator | Daily table checks high/low/open/close |
| Invalid financial values | **Missing** | Ingest quality stub accepts all |
| Units | **Missing** | No scale validation |
| Currency mismatch | Partial in analysis | Not persisted |
| Provider conflicts | Quote reconciliation only | Live 10 `data_quality_checks` rows, type `provider_reconciliation`, RELIANCE 1221 vs 1221 |
| Stale observations | Partial | Analysis `isStale` from retrieve age; screener RELIANCE stale flag false |
| Inconsistent ratios | **Missing** | Stored vs live metrics not reconciled |
| Invalid instrument mappings | Partial | Canonical RELIANCE `isin` null |

Financial ingest `runQualityChecks` only warns on empty batches and does not write `data_quality_checks`.

---

## 7. Screener financial index

| Metric | Live |
|---|---|
| Rows | 858 |
| Annual / TTM | 504 / 354 |
| Coverage row | NSE expected 2731, `refresh_completed: false` |
| Identity | symbol/exchange, no `instrument_id` |
| History | One row per period_type; no quarterly |

Screener can run (live total 143 for ROE>15) on a partial, stale universe.

---

## 8. Findings

### P0

1. Canonical statement/metric tables empty; product truth is live Yahoo.  
2. Missing debt treated as zero in leverage and EV, producing live ratios while `totalDebt` is null.  
3. Screener snapshot stale (October) and incomplete vs expected universe.

### P1

4. Balance sheet and cash flow not persisted.  
5. Consolidation hardcoded without provider proof.  
6. Units metadata inconsistent (`millions` vs `actual` vs currency-as-unit).  
7. `/financial/:symbol/statements` ignores `period=quarterly`.  
8. Two RELIANCE quarters have missing revenue/income; gap detection does not flag them.  
9. Restatements overwrite; no revision trail.  
10. Freshness reports statements missing while analysis returns 200.

### P2

11. Duplicate detection unused.  
12. No financial cross-provider reconciliation.  
13. Volume null coerced to 0 on daily upsert.

---

## 9. Remediation

1. Fix null-vs-zero in ratio calculators; recompute RELIANCE debt ratios.  
2. Persist annual/quarterly income, balance sheet, and cash flow with nulls preserved.  
3. Refresh screener metrics and mark stale by age.  
4. Honor `period` on statements or remove the unused query param from docs.  
5. Write quality checks for missing periods, units, and currency.  
6. Keep Yahoo live fallback; do not invent values for missing quarters.
