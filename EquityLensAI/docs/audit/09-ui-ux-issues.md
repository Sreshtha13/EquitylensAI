# EquityLensAI — UI/UX Issues

**Date:** 2026-12-29  
**Visual system:** Existing dark slate / sky / indigo Tailwind system. No redesign proposed.  
**Companion:** [07-frontend-functionality-audit.md](./07-frontend-functionality-audit.md)

Every issue includes screen, route, component/file, problem, expected, actual, priority, and recommended fix.

Priority: **P0** blocks core use or misleads users · **P1** material gap · **P2** quality/accessibility · **P3** polish.

---

## P0

### UX-001 Header overflows on tablet and mid-desktop widths

| Field | Detail |
|---|---|
| Screen | App shell |
| Route | All routes |
| Component/file | `frontend/components/layout/SiteHeader.tsx` |
| Problem | Desktop nav is a long horizontal list shown from `md` upward. |
| Expected | Header fits the viewport; overflow uses the mobile menu or wraps without horizontal scroll. |
| Actual | At 768px, `scrollWidth` 1122 vs `innerWidth` 768. At ~1036px desktop, `scrollWidth` 1075–1122. Mobile 390px hamburger works. |
| Priority | P0 |
| Recommended fix | Keep the existing nav items. Raise the desktop-nav breakpoint or collapse overflow into the existing hamburger until there is room. Do not restyle the product. |

### UX-002 Header hydration error overlay

| Field | Detail |
|---|---|
| Screen | App shell |
| Route | All routes |
| Component/file | `frontend/components/layout/SiteHeader.tsx` line 77 |
| Problem | Server and client markup for nav `Link` className do not match. |
| Expected | First paint hydrates without a Next.js error overlay. |
| Actual | Live overlay: “A tree hydrated but some attributes of the server rendered HTML didn't match the client properties” at `SiteHeader.tsx` 77:17. |
| Priority | P0 |
| Recommended fix | Make pathname/active-link class computation identical on server and client, or defer active styling until after mount. |

### UX-003 Stale market and news data presented as live

| Field | Detail |
|---|---|
| Screen | Home, Market, Stock detail, News, Announcements |
| Route | `/`, `/market`, `/stocks/[exchange]/[symbol]`, `/news`, `/announcements` |
| Component/file | `frontend/components/market/QuoteFreshnessBanner.tsx`; `frontend/app/news/page.tsx`; `frontend/app/announcements/page.tsx`; `backend/src/market/providers/angel/normalizer.ts`; `backend/src/news/services/newsService.ts` |
| Problem | Freshness labels do not reflect session close or last retrieval age. |
| Expected | After cash-session close, quotes show delayed/closed. News/announcements older than the freshness window show stale, with last-retrieved time. |
| Actual | RELIANCE and NIFTY labeled Live at 20:28–20:31 IST. News “Live Verified Feed” with items “5d ago”; `lastRetrievedAt` 2026-12-24. Backend `isStale` hardcoded false. |
| Priority | P0 |
| Recommended fix | Drive badges from `isStale`, session state, and `lastRetrievedAt`. Keep the current badge components; change the copy and color when data is not live. |

### UX-004 Screener pagination looks functional and does not advance

| Field | Detail |
|---|---|
| Screen | Stock screener |
| Route | `/screener` |
| Component/file | `frontend/app/screener/page.tsx`; `frontend/services/api/screener.ts`; `frontend/components/screener/ScreenerResultsTable.tsx` |
| Problem | Next/Previous update local offset but the request omits it. |
| Expected | Next shows matches 26–50 and updates “Showing”. |
| Actual | After Next, still “Showing 1–25 of 143 matches” and ZENSARTECH / YOGI / WELCORP. |
| Priority | P0 |
| Recommended fix | Pass `offset` and `limit` through `runScreener`. Disable Next while the request is in flight. |

### UX-005 Calendar empty state exposes an operator API

| Field | Detail |
|---|---|
| Screen | Corporate calendar |
| Route | `/calendar` |
| Component/file | `frontend/app/calendar/page.tsx` |
| Problem | Empty state tells end users to ingest via API. |
| Expected | Empty month says no events are available and, if needed, that data will appear after the next refresh. |
| Actual | Live Nov/Dec 2026 empty. Copy: `GET /api/v1/calendar/events/ingest/:symbol`. |
| Priority | P0 |
| Recommended fix | Replace operator copy with user-facing empty text. Keep ingest on the backend/admin path. |

### UX-006 Risk page has no loading state and fails live

| Field | Detail |
|---|---|
| Screen | Risk analysis |
| Route | `/risk` |
| Component/file | `frontend/app/risk/page.tsx` |
| Problem | After Suspense, the page has no in-flight indicator. Live request failed. |
| Expected | Skeleton or “Loading risk summary…”, then data or a recoverable error. |
| Actual | Live copy: “The database rejected the persistence operation”. No loading UI. Re-evaluate has no local error handling. |
| Priority | P0 |
| Recommended fix | Bind `isLoading`/`isFetching` to a visible state. Keep the existing error card. Fix backend persistence separately. |

---

## P1

### UX-007 Quarterly analysis prints raw statement numbers

| Field | Detail |
|---|---|
| Screen | Stock detail |
| Route | `/stocks/nse/RELIANCE` |
| Component/file | `frontend/components/stock/QuarterlyAnalysisSection.tsx` |
| Problem | Revenue and net income are rendered as unformatted integers. |
| Expected | Same ₹ Cr / $ formatting used by `FinancialStatementsTable`. |
| Actual | Live values such as `3306010000000` and `185400000000`. |
| Priority | P1 |
| Recommended fix | Reuse the statements formatter and currency from the loaded financials payload. |

### UX-008 Valuation inputs print raw numbers

| Field | Detail |
|---|---|
| Screen | Valuation |
| Route | `/valuation` |
| Component/file | `frontend/app/valuation/page.tsx` |
| Problem | Loaded inputs are shown without currency or scale. |
| Expected | Revenue, EBIT, FCF, cash, debt formatted like other financial screens. |
| Actual | Live: `Revenue: 10572190000000`, `Cash: 2140100000000`. |
| Priority | P1 |
| Recommended fix | Format with the instrument currency and the existing Cr/B helpers. |

### UX-009 Copilot ratios print raw decimals without units

| Field | Detail |
|---|---|
| Screen | AI research copilot |
| Route | `/copilot` |
| Component/file | `frontend/app/copilot/page.tsx` |
| Problem | Ratio snapshot uses `.value` directly. |
| Expected | Percent ratios show `%`; leverage shows `x`; missing values show `—`. |
| Actual | Live: `Operating margin: 11.480781181571652`, `ROE: 8.04221251819505`. |
| Priority | P1 |
| Recommended fix | Use the same ratio formatters as the stock detail ratio grid. |

### UX-010 Valuation Sensitivity and Scenarios are clickable no-ops

| Field | Detail |
|---|---|
| Screen | Valuation |
| Route | `/valuation` |
| Component/file | `frontend/app/valuation/page.tsx` |
| Problem | Buttons remain enabled when no model is saved. |
| Expected | Disabled until a model exists, or they explain that a saved model is required. |
| Actual | Live signed-out page: Sensitivity and Scenarios enabled; clicks do nothing. |
| Priority | P1 |
| Recommended fix | Disable the buttons when `activeId` is missing and show the existing signed-in/save hint. |

### UX-011 Valuation has no loading state

| Field | Detail |
|---|---|
| Screen | Valuation |
| Route | `/valuation` |
| Component/file | `frontend/app/valuation/page.tsx` |
| Problem | Inputs fetch is not bound to a loading flag. |
| Expected | Loading copy while inputs resolve. |
| Actual | First paint showed “Valuation inputs unavailable”; later the same page showed raw inputs. |
| Priority | P1 |
| Recommended fix | Show a loading state until the inputs query settles. |

### UX-012 Chart claims adjusted close and plots close

| Field | Detail |
|---|---|
| Screen | Stock detail |
| Route | `/stocks/[exchange]/[symbol]` |
| Component/file | `frontend/components/stock/StockChart.tsx` |
| Problem | Subtitle uses `adjustedClose` presence; series uses `c.close`. |
| Expected | If the subtitle says adjusted, the plotted series is adjusted close. Otherwise say close. |
| Actual | Live RELIANCE: “23 verified trading periods · Adjusted close series” while points are close. |
| Priority | P1 |
| Recommended fix | Plot `adjustedClose ?? close` when labeling adjusted, or change the subtitle to “Close series”. |

### UX-013 Research project list has no error state

| Field | Detail |
|---|---|
| Screen | Research workbench |
| Route | `/research` |
| Component/file | `frontend/app/research/page.tsx`; `frontend/hooks/useResearch.ts` |
| Problem | `useResearchProjects` exposes loading and data only. |
| Expected | Failed project fetch shows an error and retry. |
| Actual | Unauthenticated and failed lists both collapse toward empty/sign-in copy. |
| Priority | P1 |
| Recommended fix | Surface `isError` and a retry control using the existing card styles. |

### UX-014 Research workspace hides peers and news tabs

| Field | Detail |
|---|---|
| Screen | Research workspace |
| Route | `/research/[researchId]` |
| Component/file | `frontend/app/research/[researchId]/page.tsx` |
| Problem | `WorkspaceTab` includes `peers` and `news` with no buttons or panels. |
| Expected | Either ship those tabs or remove them from the type. |
| Actual | Visible tabs: reports, fundamentals, ai_assistant, notes, evidence. |
| Priority | P1 |
| Recommended fix | Add the two tabs using existing peer/news components, or drop the unused union members. |

### UX-015 Research quote fallback says Live when price is missing

| Field | Detail |
|---|---|
| Screen | Research workspace |
| Route | `/research/[researchId]` |
| Component/file | `frontend/app/research/[researchId]/page.tsx` |
| Problem | Missing quote price falls back to the string `Live`. |
| Expected | Missing price shows `—` or “Quote unavailable”. |
| Actual | Source fallback `'Live'`. |
| Priority | P1 |
| Recommended fix | Use the same unavailable quote treatment as stock detail. |

### UX-016 Preferences save has no error UI

| Field | Detail |
|---|---|
| Screen | Preferences |
| Route | `/settings/preferences` |
| Component/file | `frontend/app/settings/preferences/page.tsx` |
| Problem | Save uses `try/finally` without `catch`. |
| Expected | Failed save shows an error and keeps the form dirty. |
| Actual | Failure only clears the saving spinner. |
| Priority | P1 |
| Recommended fix | Add a catch that sets the existing error text pattern used on profile/security. |

### UX-017 Saved theme, density, and landing are unused

| Field | Detail |
|---|---|
| Screen | Preferences / app shell |
| Route | `/settings/preferences` |
| Component/file | `frontend/app/settings/preferences/page.tsx`; `frontend/app/layout.tsx`; `frontend/app/globals.css` |
| Problem | Preferences persist values the shell never reads. |
| Expected | Saved theme/density/landing change the app, or the controls are omitted until applied. |
| Actual | Layout is always dark (`color-scheme: dark`). Landing preference does not change post-login routing. |
| Priority | P1 |
| Recommended fix | Apply stored preferences in the shell, or label the controls as stored-only until wired. Prefer applying them without a new design system. |

### UX-018 Alert delivery preferences are static

| Field | Detail |
|---|---|
| Screen | Preferences |
| Route | `/settings/preferences` |
| Component/file | `frontend/app/settings/preferences/page.tsx` |
| Problem | Alert Delivery shows badges only. |
| Expected | User can view and update `/notifications/preferences`. |
| Actual | No toggles; API client exists unused. |
| Priority | P1 |
| Recommended fix | Bind the existing notification preference endpoints to the current settings card. |

### UX-019 Calendar copy points to Settings for unused features

| Field | Detail |
|---|---|
| Screen | Calendar |
| Route | `/calendar` |
| Component/file | `frontend/app/calendar/page.tsx` |
| Problem | Copy says subscriptions and reminders are managed from Settings. |
| Expected | Either Settings contains those controls, or calendar copy does not mention them. |
| Actual | Settings has no calendar subscription UI. Client helpers in `phase5.ts` are unused. |
| Priority | P1 |
| Recommended fix | Add the controls to Settings using existing form styles, or remove the Settings claim from calendar copy. |

### UX-020 News excerpts leak truncated HTML

| Field | Detail |
|---|---|
| Screen | News |
| Route | `/news` |
| Component/file | `frontend/components/news/NewsCard.tsx` |
| Problem | Sanitizer misses truncated tags. |
| Expected | Cards show plain text excerpts. |
| Actual | Live excerpts included `Details</` and `Early Trading<`. |
| Priority | P1 |
| Recommended fix | Strip remaining `<...` fragments after the current sanitizer, then truncate. |

### UX-021 Compare history/benchmark failures look like empty charts

| Field | Detail |
|---|---|
| Screen | Compare |
| Route | `/compare` |
| Component/file | `frontend/app/compare/page.tsx`; `frontend/components/compare/HistoricalCompareChart.tsx` |
| Problem | Failed history/benchmark fetches are swallowed to `null`. |
| Expected | Chart error state distinct from “No historical price observations”. |
| Actual | Catch sets null; chart shows the empty-observations message. |
| Priority | P1 |
| Recommended fix | Keep a chart error string and render it in the existing chart card. |

### UX-022 Mixed-currency compare table is readable but easy to misread

| Field | Detail |
|---|---|
| Screen | Compare |
| Route | `/compare?symbols=TCS,INFY` |
| Component/file | `frontend/components/compare/ComparisonTable.tsx` |
| Problem | TCS is INR and INFY is USD in one table. |
| Expected | Warnings plus clearly labeled units on every money cell. |
| Actual | Live table showed ₹ Cr vs $B with a mixed-currency warning. INFY multiples were `—`. |
| Priority | P1 |
| Recommended fix | Keep the warning. Add currency on each money header/cell so ₹ and $ cannot be compared by eye. |

### UX-023 Login links drop the return path

| Field | Detail |
|---|---|
| Screen | Multiple |
| Route | `/favorites`, `/watchlists`, `/settings/*`, stock favorite, `AddToWatchlistModal`, `SiteHeader` |
| Component/file | `frontend/app/favorites/page.tsx`; `frontend/app/watchlists/page.tsx`; `frontend/app/settings/*/page.tsx`; `frontend/components/stock/StockHeader.tsx`; `frontend/components/stock/AddToWatchlistModal.tsx`; `frontend/components/layout/SiteHeader.tsx` |
| Problem | Several CTAs go to `/login` without `?redirect=`. |
| Expected | After login, user returns to the gated screen. |
| Actual | Login supports safe redirect; these links omit it. Portfolio detail and research workspace do include redirect. |
| Priority | P1 |
| Recommended fix | Pass the current path as `redirect` on every sign-in CTA. |

### UX-024 Register ignores redirect

| Field | Detail |
|---|---|
| Screen | Register |
| Route | `/register` |
| Component/file | `frontend/app/register/page.tsx` |
| Problem | Success always navigates to `/watchlists`. |
| Expected | Honor the same safe `?redirect=` rules as login. |
| Actual | Source always `router.push('/watchlists')`. |
| Priority | P1 |
| Recommended fix | Reuse the login redirect sanitizer. |

### UX-025 Save actions open while signed out

| Field | Detail |
|---|---|
| Screen | Screener, Compare |
| Route | `/screener`, `/compare` |
| Component/file | `frontend/app/screener/page.tsx`; `frontend/app/compare/page.tsx` |
| Problem | Save Strategy / Save Set open without an auth check. |
| Expected | Signed-out users are sent to login with redirect, matching research “New Project”. |
| Actual | Modal opens; persistence then fails on the API. |
| Priority | P1 |
| Recommended fix | Gate the buttons with the existing auth context before opening the modal. |

### UX-026 Dashboard is a dead-end placeholder

| Field | Detail |
|---|---|
| Screen | Dashboard |
| Route | `/dashboard` |
| Component/file | `frontend/app/dashboard/page.tsx` |
| Problem | Route exists with no product function and is not in the header. |
| Expected | Either a working dashboard or no public route. |
| Actual | Live: “Coming in the next phase.” |
| Priority | P1 |
| Recommended fix | Hide the route until widgets exist, or build the dashboard from existing market/watchlist/portfolio APIs. |

### UX-027 Notifications omit several alert categories

| Field | Detail |
|---|---|
| Screen | Notifications |
| Route | `/notifications` |
| Component/file | `frontend/app/notifications/page.tsx` |
| Problem | Filter list is a subset of backend categories. No pager UI. |
| Expected | Filters cover every stored category; long lists paginate. |
| Actual | Missing volume, news, corporate event, watchlist, and system filters. Client supports limit/offset without controls. |
| Priority | P1 |
| Recommended fix | Add the missing filter chips and a Next/Previous control using existing button styles. |

### UX-028 Alert create UI omits Phase 5 types

| Field | Detail |
|---|---|
| Screen | Alerts |
| Route | `/alerts` |
| Component/file | `frontend/app/alerts/page.tsx` |
| Problem | Create form does not offer `corporate_event` or `watchlist_metric`. |
| Expected | Users can create every supported alert type. |
| Actual | Form types: price, %, volume, financial, announcement, news. |
| Priority | P1 |
| Recommended fix | Extend the existing type select and condition fields. |

### UX-029 Portfolio intelligence TWR range is locked

| Field | Detail |
|---|---|
| Screen | Portfolio detail |
| Route | `/portfolio/[portfolioId]` |
| Component/file | `frontend/components/portfolio/PortfolioIntelligencePanel.tsx` |
| Problem | `twrRange` is hardcoded `'1Y'`. Missing query data shows `—` / `…`. |
| Expected | User can change range; failed queries show error, not ellipsis. |
| Actual | Source-only; signed-in UI not browser-verified. |
| Priority | P1 |
| Recommended fix | Add range buttons matching stock chart ranges. Distinguish loading, empty, and error. |

### UX-030 Copilot peers and risk snapshot fail silently into empty

| Field | Detail |
|---|---|
| Screen | AI research copilot |
| Route | `/copilot` |
| Component/file | `frontend/app/copilot/page.tsx` |
| Problem | Risk/peers fetches catch to `null` / `[]`. |
| Expected | Unavailable vs error are distinguishable. |
| Actual | Live: “Risk summary unavailable.” and “Peer comparison unavailable.” Risk unavailability is caused by `/risk` persistence failure. |
| Priority | P1 |
| Recommended fix | Show the upstream error when the request fails, and keep honest unavailable copy when the API returns empty. |

---

## P2

### UX-031 Password visibility toggles have no accessible name

| Field | Detail |
|---|---|
| Screen | Login, Register, Reset password |
| Route | `/login`, `/register`, `/reset-password` |
| Component/file | `frontend/app/login/page.tsx` and sibling auth pages |
| Problem | Icon buttons lack `aria-label`. |
| Expected | “Show password” / “Hide password”. |
| Actual | Unnamed buttons. |
| Priority | P2 |
| Recommended fix | Add `aria-label` and `aria-pressed`. |

### UX-032 No skip-to-content link

| Field | Detail |
|---|---|
| Screen | App shell |
| Route | All |
| Component/file | `frontend/app/layout.tsx`; `frontend/components/layout/SiteHeader.tsx` |
| Problem | Keyboard users must tab through the full nav. |
| Expected | Skip link to main content. |
| Actual | None. |
| Priority | P2 |
| Recommended fix | Add a visually hidden skip link that becomes visible on focus. |

### UX-033 Chart SVGs lack text alternatives

| Field | Detail |
|---|---|
| Screen | Market, Stock detail, Compare |
| Route | `/market`, `/stocks/[exchange]/[symbol]`, `/compare` |
| Component/file | `frontend/components/stock/StockChart.tsx`; `frontend/components/compare/HistoricalCompareChart.tsx` |
| Problem | Charts are unlabeled SVG. |
| Expected | `role="img"` and a title describing symbol, range, and last value. |
| Actual | Visual-only charts. |
| Priority | P2 |
| Recommended fix | Add accessible titles; keep the current chart drawing. |

### UX-034 Market search has no BSE filter

| Field | Detail |
|---|---|
| Screen | Market overview |
| Route | `/market` |
| Component/file | `frontend/components/market/InstrumentSearch.tsx` |
| Problem | Filters are All / NSE / US. `MARKETS` includes `bse`. |
| Expected | Users can restrict search to BSE. |
| Actual | No BSE chip. |
| Priority | P2 |
| Recommended fix | Add a BSE filter using the existing chip style. |

### UX-035 Market extras ignore the US overview switch

| Field | Detail |
|---|---|
| Screen | Market overview |
| Route | `/market` |
| Component/file | `frontend/app/market/page.tsx` |
| Problem | `MarketIntelligenceExtras` always calls `useMarketOverview('nse')`. |
| Expected | Extras follow the selected market or hide when not applicable. |
| Actual | NSE extras remain after switching overview to US. |
| Priority | P2 |
| Recommended fix | Pass the selected market into the extras hook. |

### UX-036 Favorites “View Chart” goes to market, not the stock

| Field | Detail |
|---|---|
| Screen | Favorites |
| Route | `/favorites` |
| Component/file | `frontend/app/favorites/page.tsx` |
| Problem | Chart link is hardcoded `/market`. |
| Expected | Open `/stocks/{exchange}/{symbol}`. |
| Actual | Source link is `/market`. |
| Priority | P2 |
| Recommended fix | Build the stock-detail href from the favorite’s exchange and symbol. |

### UX-037 Stock search uses full page reload

| Field | Detail |
|---|---|
| Screen | Stock detail |
| Route | `/stocks/[exchange]/[symbol]` |
| Component/file | `frontend/app/stocks/[exchange]/[symbol]/page.tsx` |
| Problem | Selecting a search hit sets `window.location.href`. |
| Expected | Client navigation via the App Router. |
| Actual | Full reload. |
| Priority | P2 |
| Recommended fix | `router.push` to the instrument path. |

### UX-038 Calendar month view is a date list, not a grid

| Field | Detail |
|---|---|
| Screen | Calendar |
| Route | `/calendar` |
| Component/file | `frontend/app/calendar/page.tsx` |
| Problem | Month mode groups events by date rather than a calendar grid. |
| Expected | Month control either shows a month grid or is labeled as a grouped list. |
| Actual | List/Month toggle; month still renders grouped lists. |
| Priority | P2 |
| Recommended fix | Label the mode “Grouped by date”, or add a simple month grid using existing cards. |

### UX-039 Dense header on wide desktop

| Field | Detail |
|---|---|
| Screen | App shell |
| Route | All |
| Component/file | `frontend/components/layout/SiteHeader.tsx` |
| Problem | Twelve primary links plus account actions compete for space. |
| Expected | All destinations remain reachable without crowding. |
| Actual | Works on very wide screens; overflows earlier (UX-001). Saved comparisons are not in the header. |
| Priority | P2 |
| Recommended fix | After fixing overflow, add Saved Comparisons to the account menu next to Saved Screens. |

### UX-040 Home health uses liveness, not readiness

| Field | Detail |
|---|---|
| Screen | Home |
| Route | `/` |
| Component/file | `frontend/components/common/ApiStatus.tsx` |
| Problem | Status calls `GET /api/v1/health`. |
| Expected | User-facing “API reachable” may stay; do not imply database readiness. |
| Actual | Live “API reachable” while other screens can still fail persistence. |
| Priority | P2 |
| Recommended fix | Keep the current badge. Optionally add a readiness check labeled separately. |

### UX-041 Historical candles use `$` for non-US except NASDAQ/NYSE check

| Field | Detail |
|---|---|
| Screen | Market / stock history tables |
| Route | `/market`, stock detail |
| Component/file | `frontend/components/market/HistoricalCandles.tsx` |
| Problem | Currency symbol is `$` only for NASDAQ/NYSE; BSE would not get ₹ if that path is used. |
| Expected | INR markets use ₹. |
| Actual | NSE uses ₹; US uses $. BSE is not in the dollar list, so it would fall through to ₹ only if the else branch is INR. Verify BSE path when BSE quotes exist. |
| Priority | P2 |
| Recommended fix | Drive the symbol from instrument currency, not exchange name. |

### UX-042 Preferred currency preference is unused

| Field | Detail |
|---|---|
| Screen | Preferences and money displays |
| Route | `/settings/preferences` |
| Component/file | `frontend/app/settings/preferences/page.tsx` |
| Problem | `preferredCurrency` is saved and never applied. |
| Expected | Displays follow the preference, or the field is omitted. |
| Actual | Screens format from instrument currency. |
| Priority | P2 |
| Recommended fix | Apply conversion only if a real FX source exists; otherwise remove the unused control. |

### UX-043 Form validation is mostly HTML `required`

| Field | Detail |
|---|---|
| Screen | Auth and settings forms |
| Route | `/login`, `/register`, `/settings/*` |
| Component/file | Auth and settings pages |
| Problem | Client validation is thin beyond required fields and password match on register/reset. |
| Expected | Inline field errors before submit. |
| Actual | Login relies on required + API error. Live invalid login showed the API message. |
| Priority | P2 |
| Recommended fix | Add inline messages for email format and password rules using existing error text styles. |

### UX-044 No frontend `not-found` or `error` UI

| Field | Detail |
|---|---|
| Screen | Unknown routes and render failures |
| Route | unmatched / runtime error |
| Component/file | `frontend/app/` (missing `not-found.tsx`, `error.tsx`) |
| Problem | App has no branded not-found or error boundary pages. |
| Expected | Existing visual system used for 404 and recoverable errors. |
| Actual | Next.js defaults. |
| Priority | P2 |
| Recommended fix | Add `not-found.tsx` and `error.tsx` using current card/header styles. |

---

## P3

### UX-045 Home hero copy is Phase 2-centric

| Field | Detail |
|---|---|
| Screen | Home |
| Route | `/` |
| Component/file | `frontend/app/page.tsx` |
| Problem | Marketing copy describes an earlier phase. |
| Expected | Copy matches current product surfaces. |
| Actual | Phase 2 language on a product that already has screener, compare, research, and copilot. |
| Priority | P3 |
| Recommended fix | Update copy only; keep layout. |

### UX-046 Compare uses emoji on some actions

| Field | Detail |
|---|---|
| Screen | Compare |
| Route | `/compare` |
| Component/file | `frontend/app/compare/page.tsx` |
| Problem | Some buttons use emoji labels. |
| Expected | Text labels consistent with the rest of the app. |
| Actual | Emoji present on selected actions. |
| Priority | P3 |
| Recommended fix | Replace emoji with the existing text-button pattern. |

### UX-047 Featured stocks are a hardcoded shortlist

| Field | Detail |
|---|---|
| Screen | Stock search |
| Route | `/stocks` |
| Component/file | `frontend/app/stocks/page.tsx` |
| Problem | Landing list is five curated names. |
| Expected | Either labeled as featured or backed by a movers/universe API. |
| Actual | RELIANCE, TCS, INFY, HDFCBANK, ICICIBANK. |
| Priority | P3 |
| Recommended fix | Label the list “Featured” if it stays curated. |

---

## Accessibility and responsiveness summary

| Area | Result |
|---|---|
| Desktop | Usable on wide screens; header overflow at ~1036px |
| Tablet 768px | Header overflow confirmed live |
| Mobile 390px | Market usable; hamburger opens nav |
| Typography/spacing | Consistent dark system |
| Keyboard | Forms work; no skip link; unnamed password toggles |
| Charts | Readable visually; unlabeled for AT |
| Tables | Screener/compare usable except screener pagination and mixed FX |
| Forms | Required fields work; preferences save errors missing |

No new design system is required to fix these issues.
