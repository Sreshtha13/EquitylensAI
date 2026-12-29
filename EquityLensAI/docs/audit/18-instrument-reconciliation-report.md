# EquityLensAI — Instrument Reconciliation Report

**Date:** 2026-12-30  
**Companion:** [16-database-integrity-audit.md](./16-database-integrity-audit.md)

Identity is split across an in-memory/`market_instruments` master and canonical `instruments` + `instrument_listings`. Live probes used RELIANCE as the sample security.

---

## 1. Identity model

| Layer | Unique key | Live count |
|---|---|---:|
| Canonical security | `instruments.id`; ISIN unique if present | 2815 instruments |
| Listing | `(exchange, trading_symbol, series)` | 2802 listings |
| Legacy master | `(exchange, symbol)` | 2802 `market_instruments` |
| In-memory search | `exchange:symbol`, plus bare `symbol` last-write-wins | API `/stocks/search` |

Canonical design: one instrument, many listings. Live data: **NSE only**.

---

## 2. Live RELIANCE reconciliation

| Source | Exchange | ISIN | Canonical id | Listings |
|---|---|---|---|---|
| `GET /stocks/search?q=RELIANCE` | NSE | `INE002A01018` | n/a | n/a |
| `GET /stocks/search?q=RELIANCE&exchange=BSE` | **NSE** (BSE ignored/fallback) | `INE002A01018` | n/a | n/a |
| `GET /stocks/RELIANCE/quote?exchange=BSE` | Response `exchange: NSE` | — | — | Yahoo delayed quote |
| DB `market_instruments` RELIANCE | NSE only | **null** | `08b44f80-…` | bridged |
| DB `instruments` RELIANCE | — | **null** | same id | — |
| DB `instrument_listings` RELIANCE | NSE | — | same id | `listed`, `valid_from` 2026-12-28, `valid_to` null |
| `GET /instruments?q=RELIANCE&exchange=BSE` | returns same id | null | same | search payload `listings: []` |
| `GET /instruments/:id` | NSE listing only | null | same | one NSE listing |

**Reconciliation result:** RELIANCE is **not** uniquely identified across APIs. Search has an ISIN; both DB masters do not. BSE requests resolve to NSE. Canonical and legacy DB ISINs disagree with the in-memory search seed.

---

## 3. Universe reconciliation

| Check | Live result |
|---|---|
| Instruments with ISIN | **0 / 2815** |
| NSE listings | 2802 |
| BSE listings | **0** |
| NSE `market_instruments` | 2802 |
| BSE `market_instruments` | **0** |
| Instruments without listings | 2815 − 2802 = **13** |
| Legacy rows missing canonical bridge | 0 |
| Screener expected NSE universe | 2731 |
| Screener metric rows | 858 |

The in-memory master used at boot can still expose ISINs (search API) while PostgREST masters do not. That is split-brain identity.

---

## 4. NSE / BSE listings

Schema supports both. Angel ingest can emit NSE and BSE records, but the configured DB currently has **no BSE rows**. Backfill groups NSE+BSE only when ISIN is a 12-character value. With all ISINs null, each legacy row becomes `solo:{id}` and dual listings never merge.

`pickListing` prefers NSE when exchange is omitted. Combined with `getBySymbol` falling back to bare symbol, a BSE request can silently become NSE.

---

## 5. Symbol changes, names, delistings

| Capability | Schema | Runtime / live |
|---|---|---|
| `instruments.status` delisted/merged/suspended | Yes | RELIANCE `active`; no evidence of other statuses sampled |
| `listing_status` / `valid_from` / `valid_to` | Yes | RELIANCE `valid_to` null; `valid_from` equals backfill date, not listing history |
| `market_instruments.is_active` | Yes | Sync writes `is_active: true` always |
| Symbol-change history | Not modeled as events | No pipeline |
| Company rename history | Name columns only | Overwrite on sync |
| Historical identity | Canonical `instrument_id` could survive rename | Legacy EOD keyed by symbol; live EOD is legacy |

`findByListingSymbol` does not filter `listing_status` or `valid_to`.

---

## 6. Duplicate instruments

| Control | Status |
|---|---|
| Unique `(exchange, symbol)` on legacy master | Present |
| Partial unique ISIN on `instruments` | Present, unused live |
| Duplicate detection service | Unused |
| 13 instruments without listings | Possible orphans or incomplete backfill |
| Bare symbol index | Cross-exchange collision risk |

No live BSE duplicate pair could be tested because BSE rows are absent.

---

## 7. Findings

### P0

1. **ISIN absent on all 2815 canonical instruments** — dual-listing identity cannot reconcile.  
2. **BSE universe missing** on configured target.  
3. **BSE quote/search for RELIANCE returns NSE** — wrong listing identity.  
4. **Search ISIN vs DB ISIN mismatch** for RELIANCE.

### P1

5. 13 instruments without listings.  
6. Delisting not preserved on sync (`is_active: true`).  
7. Listing validity window unused.  
8. History keyed by symbol, so a rename would orphan or mix series.  
9. `/instruments` search with `exchange=BSE` still returns the NSE instrument id.

### P2

10. `series` / `security_code` unused.  
11. News matcher uses in-memory master, not canonical DB.  
12. Stock-master job updates legacy table only.

---

## 8. Remediation

1. Backfill ISIN onto `market_instruments` and `instruments` from a verified master.  
2. Ingest BSE listings; merge NSE/BSE by ISIN.  
3. Make `getBySymbol(symbol, exchange)` fail closed when that exchange listing is missing; do not fall back to another exchange.  
4. Investigate 13 instruments without listings.  
5. Stop forcing `is_active: true`; map provider delist flags.  
6. Keep both masters until `/stocks/search` and `/instruments` return the same ISIN, exchange, and id for RELIANCE.

Do not delete legacy instrument rows during reconciliation.
