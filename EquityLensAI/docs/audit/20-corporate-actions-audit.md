# EquityLensAI — Corporate Actions Audit

**Date:** 2026-12-30  
**Companion:** [16-database-integrity-audit.md](./16-database-integrity-audit.md)

Structured corporate actions are modeled. On the configured target they are **not populated**. Product APIs fall back to announcements with null dates and amounts.

---

## 1. Stores

| Store | Live rows | Role |
|---|---:|---|
| `corporate_announcements` | 698 | Exchange feed; RELIANCE 3 rows |
| `corporate_actions` | **0** | Structured actions |
| `dividend_events` | 0 | Phase 5 dividend calendar |
| `investment_events` | 0 | Calendar events; live `/calendar/events` empty |
| Adjustment engine | on-demand | Splits/bonus only, if ratios and dates exist |

---

## 2. Live RELIANCE corporate actions

`GET /api/v1/stocks/RELIANCE/corporate-actions?exchange=NSE`:

| Field | Value |
|---|---|
| `source` | `announcements` |
| `actionType` | `dividend` |
| `title` | Outcome of Board Meeting - Dividend Recommendation |
| `announcementDate` | 2026-10-22 |
| `exDate` | **null** |
| `recordDate` | **null** |
| `effectiveDate` | **null** |
| `amountPerShare` | **null** |
| ratios | **null** |

The title states a dividend recommendation. The API does not invent an amount. That is correct for non-fabrication, and incomplete for dividend tracking.

Because `corporate_actions` is empty, `listForSymbol` uses the announcement fallback. If sparse structured rows were inserted later, the fallback would stop even if dates remained null (`corporateActionService` prefers any structured rows).

Instrument route `GET /instruments/:id/corporate-actions` reads structured rows only and would currently return empty.

---

## 3. Action-type coverage

| Type | Schema | Ingest mapping | Live structured | Price adjustment |
|---|---|---|---|---|
| Dividend | yes | from announcement category | none | not applied (by design) |
| Stock split | yes | yes | none | only if ratios present |
| Bonus | yes | yes | none | only if ratios present |
| Rights | yes | yes | none | no price factor |
| Buyback | yes | ingest mapper returns null | none | n/a |
| Other | yes | partial | none | n/a |

`upsertFromAnnouncement` stores `action_type`, `announcement_date`, `external_reference` only. The `title` argument is unused. Ex-date, record date, effective date, ratios, and amounts are not parsed.

---

## 4. Dates

Expected: ex-date, record date, effective/payment date as distinct fields.

Actual live: only announcement date. Adjustment engine uses `exDate ?? effectiveDate ?? announcementDate`. If structured ingest later stored only announcement dates, adjustments could run on the wrong day.

---

## 5. Historical adjustment

| Path | Behavior |
|---|---|
| Default history | Unadjusted or provider series; API may still show `adjustedClose` equal to `close` |
| `adjustCorporateActions=true` | Applies split/bonus factors backward when structured actions have ratios and dates |
| Live RELIANCE adjusted request | Returned candles; no usable structured split/bonus rows exist, so factors cannot be applied from DB |
| Legacy daily upsert | Writes `adjustment_status: 'split_adjusted'` with **no** adjustment math |
| Dividends | Not used to adjust prices |
| Rights | No factor |

Live daily sample for RELIANCE: `adjustment_status: split_adjusted`, `quality_flag: verified`, source `angel`. That label is not supported by corporate-action evidence.

Tests cover factor math (`corporateActionAdjustment.test.ts`) with synthetic ratios. They do not prove live NSE adjustments.

---

## 6. Dividends and calendar

Phase 5 `dividend_events` is empty. `investment_events` is empty, matching the empty calendar API. Dividend tracking that copies `listForSymbol` would persist null ex-dates and amounts if run.

RLS: `dividend_events` and `investment_events` have SELECT policies but repository SQL never enables RLS (inventory test failed on `dividend_events`).

---

## 7. Provenance

Structured CA schema has provider FK, external reference, ingested_at, instrument_id. Live table empty, so none of that is observable.

Announcement fallback has source URL and announcement id, but not structured dates.

---

## 8. Findings

### P0

1. `corporate_actions` empty on configured target.  
2. Daily bars labeled `split_adjusted` without adjustment.  
3. Calendar/dividend event tables empty.

### P1

4. Live dividend action missing ex/record/effective dates and amount.  
5. Ingest does not parse title or filing fields into structured columns.  
6. Structured-row preference can hide a better announcement fallback.  
7. Adjustment cannot run without ratios/dates.  
8. Rights/buyback incomplete.  
9. Instrument CA endpoint has no announcement fallback.

### P2

10. Dividends correctly excluded from price adjustment, but not documented on the API payload.  
11. Unique `(provider_id, external_reference)` allows null duplicates.  
12. RLS enablement missing on dividend/investment event tables.

---

## 9. Remediation

1. Run corporate-action sync after announcements exist; persist structured rows.  
2. Parse ex-date, record date, amount, and ratios only from source documents; leave null when absent.  
3. Change daily upsert default to `unadjusted` until a versioned adjustment job exists.  
4. Apply adjustments only when factor inputs are complete; return `calculationVersion` and factors.  
5. Populate `investment_events` / `dividend_events` from structured actions, not null announcement fallbacks.  
6. Enable RLS on the Phase 5 event tables.  
7. Keep announcement fallback, but do not fabricate amounts.

Do not backfill guessed ex-dates or dividend amounts.
