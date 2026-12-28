# EquityLensAI — P1 FX and Portfolio Valuation Regression Report

**Date:** 2026-12-25  
**Status:** PARTIAL — service-level FX regression tests passed; authenticated live portfolio valuation UI was not exercised

## 1. Required behavior

- Identity rate `1.0` is allowed only when `from === to`.
- Missing, invalid, or failed FX observations must not be replaced with `84.0` or a guessed rate.
- Stale rates must be labeled `STALE`.
- Unpriced or FX-unavailable holdings must remain unpriced and excluded from authoritative totals.
- Frontend summary/holdings components already disclose `fxStatus`, unpriced counts, and unavailable totals.

Source search found no remaining `84.0` or `fallback_estimate` FX fabrication.

## 2. Automated tests

`backend/tests/fxCurrency.test.ts` passed 13/13:

| Scenario | Result |
|---|---|
| Same-currency identity | VERIFIED `1.0` |
| Valid current provider rate | VERIFIED |
| Cached verified rate | Reused without a second provider call |
| Stale provider timestamp | STALE |
| Provider unavailable | UNAVAILABLE, `rate: null` |
| Invalid provider rate | INVALID or UNAVAILABLE, `rate: null` |
| Unsupported pair | UNAVAILABLE |
| Provider failure after stale observation | STALE cached observation, not a guessed rate |
| Historical provider failure | UNAVAILABLE |
| Dated historical candle | VERIFIED |
| Missing FX on USD holding in INR portfolio | `marketValue: null`, not converted with `1.0` |
| Mixed-currency portfolio with missing FX | USD holding unpriced; INR holding priced; total excludes unpriced value |
| All quotes missing | holding unpriced, market value null |

Portfolio API valuation paths remain covered by `phase10Portfolio.test.ts` in the full suite.

## 3. Frontend agreement

`PortfolioSummaryCard` and `HoldingsTable` render `fxStatus`, unpriced counts, and `Unavailable` rather than zero when valuation is missing. Authenticated browser rendering of those states was not executed because no staging session was created.

## 4. Live provider checks

No live Yahoo FX quote was requested in this pass. Provider-backed VERIFIED/STALE classification in production remains unverified beyond unit mocks.

## 5. Remaining risks

- Live FX provider outage was not induced.
- Cross-currency authenticated portfolio UI was not browser-verified.
