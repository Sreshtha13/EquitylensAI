# EquityLensAI — Frontend Integration Gaps

**Date:** 2026-12-29  
**Companion:** [07-frontend-functionality-audit.md](./07-frontend-functionality-audit.md)

This document lists frontend-to-API gaps: wrong or unused clients, mock vs real data, missing states, and backend contracts the UI does not honor.

Every issue includes screen, route, component/file, problem, expected, actual, priority, and recommended fix.

---

## 1. Data-source map

| Screen | Actual frontend source | Real or mock | Notes |
|---|---|---|---|
| Home | `/health`, `/market/overview`, `/market/providers` | Real | Health is liveness |
| Dashboard | None | N/A | Placeholder |
| Market | `/market/overview`, `/stocks/quote`, `/stocks/history`, `/market/instruments/search` | Real | Legacy quote path |
| Stocks search | `/stocks/search` | Real | Canonical search is `/instruments` |
| Stock detail | Canonical quote plus financials, ratios, news, announcements, research, shareholding | Real | Dual quote path remains |
| Calendar | `GET /calendar/events` | Real, empty live | Ingest is backend/ops |
| News | `GET /news`, freshness | Real, stale live | `isStale` hardcoded false |
| Announcements | `GET /announcements` | Real, stale live | Same freshness issue |
| Screener | `POST /screener/run` | Real | Offset/limit omitted |
| Compare | `POST /compare`, history | Real | Mixed INR/USD |
| Copilot | `/ai/research`, financials, risk, peers | Real | Risk depends on `/risk` |
| Risk | `/risk/company/:id/summary` | Real, failed live | `PERSISTENCE_FAILED` |
| Valuation | `/valuation/company/:id/inputs` | Real | Unformatted in UI |
| Research lookup | `/research/fundamentals/:symbol` | Real | Projects need auth |
| Portfolio / watchlists / alerts / settings | Matching `/api/v1` resources | Real APIs | Signed-in UI unverified |
| Admin | None | Backend only | No UI |
| Mutual funds | None | Provider blocked | No NAV screen |

No public screen in this pass was found rendering hardcoded mock quotes in place of the API. Featured stock links and default symbols (`RELIANCE`, `TCS`) are curated defaults, not mock payloads.

---

## P0

### IG-001 Screener run client drops pagination

| Field | Detail |
|---|---|
| Screen | Stock screener |
| Route | `/screener` |
| Component/file | `frontend/services/api/screener.ts`; `frontend/app/screener/page.tsx` |
| Problem | `runScreener` posts `rootGroup`, `period`, `exchange`, `sort`, `query` only. `executeScreener` supports `offset`/`limit`, but the page uses `runScreener`. |
| Expected | Next requests `offset=25&limit=25` and the table shows the next page. |
| Actual | Live Next kept page 1 of 143. |
| Priority | P0 |
| Recommended fix | Send `offset`, `limit`, and `selectedColumns` from `executeCurrentScreen`. |

### IG-002 Risk summary persistence fails

| Field | Detail |
|---|---|
| Screen | Risk, Copilot |
| Route | `/risk`, `/copilot` |
| Component/file | `frontend/app/risk/page.tsx`; `frontend/app/copilot/page.tsx`; backend risk persistence |
| Problem | Company risk summary cannot persist. |
| Expected | `GET /risk/company/NSE:RELIANCE/summary` returns scores and flags. |
| Actual | Live API `PERSISTENCE_FAILED`. Risk page showed the database rejection. Copilot showed risk unavailable. |
| Priority | P0 |
| Recommended fix | Repair the persistence path, then re-verify both screens. Frontend should still show loading and retry. |

### IG-003 Quote and news freshness flags are not trustworthy

| Field | Detail |
|---|---|
| Screen | Home, Market, Stock detail, News, Announcements |
| Route | `/`, `/market`, `/stocks/[exchange]/[symbol]`, `/news`, `/announcements` |
| Component/file | `backend/src/market/providers/angel/normalizer.ts`; `backend/src/news/services/newsService.ts`; frontend freshness banners |
| Problem | Providers/services force live/fresh. |
| Expected | Frontend badges follow computed staleness and session state. |
| Actual | Angel `freshness: 'live'`, `isStale: false`. News/announcements `isStale: false` with `lastRetrievedAt` 2026-12-24. |
| Priority | P0 |
| Recommended fix | Compute `isStale` on the backend; frontend must display it. |

### IG-004 Calendar events API returns empty; UI exposes ingest

| Field | Detail |
|---|---|
| Screen | Calendar |
| Route | `/calendar` |
| Component/file | `frontend/app/calendar/page.tsx`; `frontend/services/api/phase5.ts` |
| Problem | Public calendar has no events; empty copy points at ingest. Subscriptions/reminders clients are unused. |
| Expected | Events list from stored calendar data; user subscription UI if the product claims it. |
| Actual | Live `GET /calendar/events` returned `[]` for Nov/Dec 2026. |
| Priority | P0 |
| Recommended fix | Ingest/store events on the backend. Wire or remove subscription APIs. Change empty copy. |

### IG-005 No admin UI for existing admin APIs

| Field | Detail |
|---|---|
| Screen | Administrative dashboards |
| Route | none |
| Component/file | Backend `/admin/*`; no `frontend/app/admin` |
| Problem | Requested admin surface is missing. |
| Expected | Authenticated admin screens for ingestion, providers, and jobs. |
| Actual | No route. |
| Priority | P0 |
| Recommended fix | Add admin pages only after role checks exist on both API and UI. |

### IG-006 Authenticated CRUD not browser-verified

| Field | Detail |
|---|---|
| Screen | Portfolio, watchlists, favorites, alerts, notifications, saved screens/comparisons, research, settings |
| Route | `/portfolio`, `/watchlists`, `/favorites`, `/alerts`, `/notifications`, `/screener/saved`, `/compare/saved`, `/research/*`, `/settings/*` |
| Component/file | Corresponding `page.tsx` files and API clients |
| Problem | This audit verified gates only. |
| Expected | Signed-in create/read/update/delete, loading, empty, and error states confirmed in the browser. |
| Actual | Unauthenticated gates work. CRUD remains source-reviewed. |
| Priority | P0 |
| Recommended fix | Run a signed-in browser pass before declaring those screens complete. |

---

## P1

### IG-007 Dual quote and search paths

| Field | Detail |
|---|---|
| Screen | Market, Stocks, Stock detail |
| Route | `/market`, `/stocks`, `/stocks/[exchange]/[symbol]` |
| Component/file | `frontend/services/api/stocks.ts`; `frontend/services/api/market.ts`; stock/market pages |
| Problem | UI still calls legacy `/stocks/quote` and `/stocks/search` beside canonical `/instruments`. |
| Expected | One canonical instrument/quote contract. |
| Actual | Both paths exist; stock detail uses canonical quote with legacy fallback in places. |
| Priority | P1 |
| Recommended fix | Point all screens at `/instruments` and canonical quotes; keep legacy only as a temporary adapter. |

### IG-008 Research “Use Template” ignores template id

| Field | Detail |
|---|---|
| Screen | Research templates |
| Route | `/research/templates` |
| Component/file | `frontend/app/research/templates/page.tsx`; `frontend/components/research/CreateProjectModal.tsx` |
| Problem | `openTemplate()` is called with no `tpl.id`. Modal defaults to `comprehensive_research`. |
| Expected | Creating from a template preselects that template. |
| Actual | Source: every Use Template opens the same default. |
| Priority | P1 |
| Recommended fix | Pass `tpl.id` into the modal’s `selectedTemplateId`. |

### IG-009 Report notes are not filtered by `reportId`

| Field | Detail |
|---|---|
| Screen | Report editor |
| Route | `/research/[researchId]/reports/[reportId]` |
| Component/file | `frontend/components/research/ResearchNotesPanel.tsx` |
| Problem | `reportId` is written on create; `filteredNotes` filters tag/section only. |
| Expected | Report editor shows notes for that report. |
| Actual | Project notes leak into the report view. |
| Priority | P1 |
| Recommended fix | Filter `note.reportId === reportId` when the prop is set. |

### IG-010 Saved comparison open drops period and scope

| Field | Detail |
|---|---|
| Screen | Saved comparisons |
| Route | `/compare/saved` |
| Component/file | `frontend/app/compare/saved/page.tsx` |
| Problem | `handleOpen` navigates with symbols only. Cards display period and scope. |
| Expected | Open restores symbols, period, and scope. |
| Actual | Source navigates to `/compare?symbols=...` only. |
| Priority | P1 |
| Recommended fix | Include `period` and `scope` query params and read them on `/compare`. |

### IG-011 Screener CSV exports the current page only

| Field | Detail |
|---|---|
| Screen | Stock screener |
| Route | `/screener` |
| Component/file | `frontend/components/screener/ScreenerResultsTable.tsx` |
| Problem | Export uses the rows currently in the table. |
| Expected | Export all matches or clearly label “Export this page”. |
| Actual | Current page CSV. Pagination is also broken, so export is page 1. |
| Priority | P1 |
| Recommended fix | After pagination works, either fetch all pages for export or label the button. |

### IG-012 Compare benchmark and history errors are swallowed

| Field | Detail |
|---|---|
| Screen | Compare |
| Route | `/compare` |
| Component/file | `frontend/app/compare/page.tsx` |
| Problem | `catch` sets history/benchmark to `null`. |
| Expected | Failed requests surface an error. |
| Actual | UI falls through to empty chart copy. |
| Priority | P1 |
| Recommended fix | Store the error and render it. |

### IG-013 News category filter vs stored category mismatch

| Field | Detail |
|---|---|
| Screen | News |
| Route | `/news` |
| Component/file | `frontend/app/news/page.tsx`; backend news ingest |
| Problem | UI offers Earnings; stored items are `Market News`. |
| Expected | Earnings filter returns earnings items, or the chip is hidden until classified. |
| Actual | Live Earnings filter returned empty. |
| Priority | P1 |
| Recommended fix | Classify ingest categories to match the filter enum, or drive chips from distinct stored categories. |

### IG-014 Copilot and valuation depend on failing risk/peer APIs

| Field | Detail |
|---|---|
| Screen | Copilot, Valuation |
| Route | `/copilot`, `/valuation` |
| Component/file | `frontend/app/copilot/page.tsx`; `frontend/app/valuation/page.tsx` |
| Problem | Snapshot panels call risk and peers; failures become unavailable. |
| Expected | Peers and risk load when those APIs succeed. |
| Actual | Live copilot: peers unavailable; risk unavailable due to persistence failure. |
| Priority | P1 |
| Recommended fix | Fix upstream APIs; show request errors separately from empty peer sets. |

### IG-015 Preferences client does not load notification preferences

| Field | Detail |
|---|---|
| Screen | Preferences |
| Route | `/settings/preferences` |
| Component/file | `frontend/app/settings/preferences/page.tsx`; `frontend/services/api/phase5.ts` |
| Problem | Notification preference endpoints are unused. |
| Expected | Settings reads/writes `/notifications/preferences`. |
| Actual | Static badges. |
| Priority | P1 |
| Recommended fix | Call the existing client from the Alert Delivery card. |

### IG-016 Calendar subscription and reminder clients unused

| Field | Detail |
|---|---|
| Screen | Calendar, Settings |
| Route | `/calendar`, `/settings/preferences` |
| Component/file | `frontend/services/api/phase5.ts`; `frontend/app/calendar/page.tsx` |
| Problem | `listCalendarSubscriptions` / `createCalendarReminder` exist only in the client module. |
| Expected | UI for the APIs the calendar copy mentions. |
| Actual | No screen calls them. |
| Priority | P1 |
| Recommended fix | Add Settings controls or stop advertising the feature. |

### IG-017 Alerts evaluate is a global job trigger

| Field | Detail |
|---|---|
| Screen | Alerts |
| Route | `/alerts` |
| Component/file | `frontend/app/alerts/page.tsx` |
| Problem | “Run Evaluation” calls `POST /alerts/evaluate` for the global job. |
| Expected | Evaluate the current user’s alerts, or hide the control from non-admin users. |
| Actual | Source triggers the global endpoint. |
| Priority | P1 |
| Recommended fix | Use a user-scoped evaluate endpoint, or restrict the button. |

### IG-018 Research project query has no error channel

| Field | Detail |
|---|---|
| Screen | Research workbench |
| Route | `/research` |
| Component/file | `frontend/hooks/useResearch.ts`; `frontend/app/research/page.tsx` |
| Problem | Hook does not expose `isError`. |
| Expected | Failed `/research/projects` shows error. |
| Actual | Page can only show loading or empty/unauth copy. |
| Priority | P1 |
| Recommended fix | Return query error state from the hook and render it. |

### IG-019 No Next.js middleware session gate

| Field | Detail |
|---|---|
| Screen | All protected routes |
| Route | `/portfolio`, `/watchlists`, `/settings/*`, etc. |
| Component/file | `frontend/` (no `middleware.ts`) |
| Problem | Protection is client-only after hydration. |
| Expected | Unauthenticated requests to protected routes redirect before page JS, while APIs remain the authority. |
| Actual | Pages render a gate or client redirect. Tokens live in `localStorage`. |
| Priority | P1 |
| Recommended fix | Add middleware only if session cookies exist; otherwise keep client gates and ensure every protected API stays `requireAuth`. |

### IG-020 No frontend automated tests

| Field | Detail |
|---|---|
| Screen | All |
| Route | all |
| Component/file | `frontend/package.json` |
| Problem | No test script or component tests. |
| Expected | Critical flows (login error, screener pagination, quote formatting) have tests. |
| Actual | Zero frontend tests. |
| Priority | P1 |
| Recommended fix | Add a test runner and cover the P0 interaction bugs. |

### IG-021 Mutual fund and ETF product APIs have no screens

| Field | Detail |
|---|---|
| Screen | Mutual funds and ETFs |
| Route | none |
| Component/file | Portfolio pages only |
| Problem | Requested MF/ETF surfaces are missing. MF NAV is provider-blocked. |
| Expected | Dedicated discovery/detail or an honest “not available” product page. |
| Actual | No routes. ETFs can appear as equity-like instruments if listed. |
| Priority | P1 |
| Recommended fix | Add honest unavailable pages until a provider exists; do not fake NAVs. |

### IG-022 Dashboard has no data integration

| Field | Detail |
|---|---|
| Screen | Dashboard |
| Route | `/dashboard` |
| Component/file | `frontend/app/dashboard/page.tsx` |
| Problem | Placeholder with no API calls. |
| Expected | Watchlist, portfolio, alerts, or market widgets. |
| Actual | “Coming in the next phase.” |
| Priority | P1 |
| Recommended fix | Compose existing authenticated APIs or remove the route from public navigation. |

### IG-023 Stock detail financials vs quarterly formatting contract

| Field | Detail |
|---|---|
| Screen | Stock detail |
| Route | `/stocks/[exchange]/[symbol]` |
| Component/file | `frontend/components/financial/FinancialStatementsTable.tsx`; `frontend/components/stock/QuarterlyAnalysisSection.tsx` |
| Problem | Same financial payload is formatted in one component and raw in another. |
| Expected | One formatting contract for money fields. |
| Actual | Statements ₹ Cr; quarterly raw integers. Cash-flow key `depreciationAndAmortization` matches the domain (not a missing-value bug). |
| Priority | P1 |
| Recommended fix | Share the statements formatter with quarterly analysis. |

### IG-024 Register and several gates drop post-auth destination

| Field | Detail |
|---|---|
| Screen | Register, Favorites, Watchlists, Settings |
| Route | `/register`, `/favorites`, `/watchlists`, `/settings/*` |
| Component/file | Those pages; `frontend/app/login/page.tsx` |
| Problem | Login can honor redirect; other entry points do not pass it. |
| Expected | Auth round-trip returns to the originating screen. |
| Actual | Register always goes to `/watchlists`. Several sign-in links are bare `/login`. |
| Priority | P1 |
| Recommended fix | Standardize redirect query handling across login, register, and gates. |

---

## P2

### IG-025 Market extras always request NSE overview

| Field | Detail |
|---|---|
| Screen | Market overview |
| Route | `/market` |
| Component/file | `frontend/app/market/page.tsx` |
| Problem | Extras ignore the US switcher. |
| Expected | Extras follow selected market. |
| Actual | `useMarketOverview('nse')` hardcoded. |
| Priority | P2 |
| Recommended fix | Pass the selected market. |

### IG-026 Instrument search omits BSE

| Field | Detail |
|---|---|
| Screen | Market overview |
| Route | `/market` |
| Component/file | `frontend/components/market/InstrumentSearch.tsx` |
| Problem | Exchange chips exclude BSE. |
| Expected | BSE searchable if the instruments API supports it. |
| Actual | All / NSE / US. |
| Priority | P2 |
| Recommended fix | Add BSE if `/market/instruments/search` returns BSE rows. |

### IG-027 Favorites chart link ignores instrument identity

| Field | Detail |
|---|---|
| Screen | Favorites |
| Route | `/favorites` |
| Component/file | `frontend/app/favorites/page.tsx` |
| Problem | Navigation does not use the favorite’s exchange/symbol. |
| Expected | Open the matching stock detail route. |
| Actual | `/market`. |
| Priority | P2 |
| Recommended fix | Link to `/stocks/{exchange}/{symbol}`. |

### IG-028 Notifications client pagination unused in UI

| Field | Detail |
|---|---|
| Screen | Notifications |
| Route | `/notifications` |
| Component/file | `frontend/app/notifications/page.tsx`; notifications API client |
| Problem | Client accepts `limit`/`offset`; page has no pager. |
| Expected | Users can reach older notifications. |
| Actual | First page only, plus incomplete category filters. |
| Priority | P2 |
| Recommended fix | Add pager controls and missing category filters. |

### IG-029 Home health is not readiness

| Field | Detail |
|---|---|
| Screen | Home |
| Route | `/` |
| Component/file | `frontend/components/common/ApiStatus.tsx` |
| Problem | Liveness success can coexist with persistence failures. |
| Expected | Status copy matches the endpoint. |
| Actual | “API reachable” from `/health`. |
| Priority | P2 |
| Recommended fix | Keep liveness; add readiness only if labeled as such. |

### IG-030 Shareholding, segments, breadth, FII/DII remain unavailable

| Field | Detail |
|---|---|
| Screen | Market, Stock detail, Risk |
| Route | `/market`, `/stocks/[exchange]/[symbol]`, `/risk` |
| Component/file | Market extras, shareholding/segment panels, risk page |
| Problem | Provider coverage is missing. |
| Expected | Honest unavailable states until a provider exists. |
| Actual | Live UI is honest. This is a data-coverage gap, not a fake-data bug. |
| Priority | P2 |
| Recommended fix | Keep honest empty states. Integrate a provider before showing numbers. |

### IG-031 Consensus EPS unavailable on valuation

| Field | Detail |
|---|---|
| Screen | Valuation |
| Route | `/valuation` |
| Component/file | `frontend/app/valuation/page.tsx` |
| Problem | Consensus EPS has no provider. |
| Expected | Honest unavailable, which the page already shows. |
| Actual | Live: “Consensus EPS unavailable (no verified provider).” |
| Priority | P2 |
| Recommended fix | Leave the honest state until a verified consensus source exists. |

### IG-032 Preferred currency and default exchange unused by data screens

| Field | Detail |
|---|---|
| Screen | Preferences, Market, Screener |
| Route | `/settings/preferences` |
| Component/file | Preferences page; market/screener pages |
| Problem | Saved defaults are not applied to queries. |
| Expected | Default exchange/period seed those screens. |
| Actual | Screens use their own defaults (`nse`, annual, etc.). |
| Priority | P2 |
| Recommended fix | Read preferences after auth and seed the existing selectors. |

---

## P3

### IG-033 Featured stock list is not an API universe

| Field | Detail |
|---|---|
| Screen | Stock search |
| Route | `/stocks` |
| Component/file | `frontend/app/stocks/page.tsx` |
| Problem | Hardcoded five symbols. |
| Expected | Labeled featured list or API-backed movers. |
| Actual | Static links. Search itself is live. |
| Priority | P3 |
| Recommended fix | Label as featured or load movers from the market API. |

---

## 2. Consistency across screens

| Topic | Consistent? | Evidence |
|---|---|---|
| RELIANCE price | Yes on public quote surfaces | ₹1,221.00 on market and stock detail |
| INR statement scale | Partial | Statements ₹ Cr; quarterly/valuation/copilot raw |
| Currency on compare | Warned, mixed | TCS INR vs INFY USD |
| Freshness | No | Live labels after hours; news 5d old |
| Unavailable data | Mostly yes | Breadth, FII/DII, segments, shareholding, consensus EPS |
| Auth gates | Partial | Gates exist; redirect handling inconsistent |
| Canonical vs legacy market APIs | No | `/stocks/*` and `/instruments` both used |

---

## 3. Integration completeness

Public read paths for market, stock financials, news, announcements, screener run, and compare **do reach real APIs**. They are not complete integrations: pagination, freshness, formatting, error swallowing, and unused clients remain.

Authenticated write paths are implemented in source and **not confirmed live** in this audit.

Admin, dashboard, mutual funds, and ETF product screens have **no frontend integration**.
