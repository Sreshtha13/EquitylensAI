# EquityLensAI — UI/UX Issues Register

**Audit date:** 2025-12-29  
**Format:** Each issue includes screen, route, file reference, behaviour gap, priority, and recommended fix.

**Priority:** **P0** user-blocking or misleading; **P1** major incomplete feature; **P2** polish, a11y, consistency; **P3** nice-to-have.

---

## Authentication & onboarding

### FE-REG-001 — Register ignores post-signup redirect

| Field | Value |
|-------|-------|
| **Screen** | Register |
| **Route** | `/register` |
| **Component** | `frontend/app/register/page.tsx` |
| **Problem** | Inconsistent deep-linking after signup vs login. |
| **Expected** | Honour `?redirect=/path` when present and safe, same as login. |
| **Actual** | On success always `router.push('/watchlists')`; no `useSearchParams`. |
| **Priority** | P2 |
| **Recommended fix** | Reuse `getSafeRedirect` from login and apply after non-verification signup. |

### FE-AUTH-002 — No edge middleware for protected routes

| Field | Value |
|-------|-------|
| **Screen** | All authenticated areas |
| **Route** | `/portfolio`, `/watchlists`, etc. |
| **Component** | *(missing)* `frontend/middleware.ts` |
| **Problem** | Users can load shell before client auth gate flashes. |
| **Expected** | Server or edge redirect for unauthenticated access to private routes. |
| **Actual** | Client-only `useAuth` gates; API returns 401. |
| **Priority** | P2 |
| **Recommended fix** | Add Next.js middleware checking session cookie or defer to documented client-only model with skeleton-only flash mitigation. |

---

## Dashboard & navigation

### FE-DASH-001 — Dashboard is a non-functional placeholder

| Field | Value |
|-------|-------|
| **Screen** | Dashboard |
| **Route** | `/dashboard` |
| **Component** | `frontend/app/dashboard/page.tsx` |
| **Problem** | Product area advertised in audit scope has no functionality. |
| **Expected** | Personalized summary or redirect to user `defaultLandingPage`. |
| **Actual** | Static “Coming in the next phase.” |
| **Priority** | P1 |
| **Recommended fix** | Implement dashboard or remove route; add nav link when ready. |

### FE-NAV-001 — Dashboard orphaned from primary nav

| Field | Value |
|-------|-------|
| **Screen** | Global header |
| **Route** | `/dashboard` |
| **Component** | `frontend/components/layout/SiteHeader.tsx` |
| **Problem** | Route exists but undiscoverable. |
| **Expected** | Linked when implemented, or route removed. |
| **Actual** | No nav entry. |
| **Priority** | P3 |
| **Recommended fix** | Add conditional nav item or delete placeholder route. |

### FE-NAV-002 — Dense primary nav on tablet/desktop

| Field | Value |
|-------|-------|
| **Screen** | Global header |
| **Route** | All |
| **Component** | `SiteHeader.tsx` (`navLinks` ~17 items when signed in) |
| **Problem** | Cognitive load and horizontal crowding on medium widths. |
| **Expected** | Grouped nav or “More” menu for Phase 4 items. |
| **Actual** | Single flat row (`hidden md:flex`). |
| **Priority** | P2 |
| **Recommended fix** | Group Markets / Research / Portfolio without changing visual tokens. |

---

## Home & system health

### FE-HEALTH-001 — Home health is liveness only

| Field | Value |
|-------|-------|
| **Screen** | Home |
| **Route** | `/` |
| **Component** | `frontend/components/common/ApiStatus.tsx`, `services/api/health.ts` |
| **Problem** | Users may think backend + DB are fully ready. |
| **Expected** | Readiness indicator (DB, providers) or honest label “API process up”. |
| **Actual** | `GET /api/v1/health` only; copy says “API reachable”. |
| **Priority** | P2 |
| **Recommended fix** | Call readiness endpoint if exposed, or rename label to “API liveness”. |

### FE-HEALTH-002 — Marketing “Live Market Data Active” unconditional

| Field | Value |
|-------|-------|
| **Screen** | Home |
| **Route** | `/` |
| **Component** | `frontend/app/page.tsx` |
| **Problem** | Misleading when providers down or session closed. |
| **Expected** | Badge driven by overview health or provider config. |
| **Actual** | Static animated badge always on. |
| **Priority** | P2 |
| **Recommended fix** | Bind badge to `useMarketOverview` or `useMarketProviders` configured state. |

---

## Market data & freshness

### FE-FRESH-001 — “Live” freshness after market close

| Field | Value |
|-------|-------|
| **Screen** | Market terminal, quote cards, holdings |
| **Route** | `/market`, `/stocks/...`, `/portfolio/...` |
| **Component** | `QuoteCard.tsx`, `HoldingsTable.tsx`, `MarketOverviewBar.tsx` |
| **Problem** | Overstates real-time status (P0 browser finding). |
| **Expected** | “Live” only during session; otherwise “Delayed” / “Last close”. |
| **Actual** | Backend `freshness === 'live'` rendered with pulse animation regardless of observation age. |
| **Priority** | P1 |
| **Recommended fix** | Combine `isStale`, `observedAt`, and exchange calendar in UI; align copy with backend semantics. |

### FE-FRESH-002 — Stale banner not on all quote surfaces

| Field | Value |
|-------|-------|
| **Screen** | Market quote |
| **Route** | `/market` |
| **Component** | `QuoteCard.tsx` vs `DataFreshnessBanner.tsx` on stock page |
| **Problem** | Inconsistent stale visibility. |
| **Expected** | Canonical freshness chip everywhere quotes shown. |
| **Actual** | Stock page has `DataFreshnessBanner`; market `QuoteCard` uses optional `isStale` sublabel only. |
| **Priority** | P2 |
| **Recommended fix** | Reuse `DataFreshnessBanner` or shared chip component on market page. |

---

## Stock discovery & detail

### FE-STK-001 — Featured stocks hardcoded

| Field | Value |
|-------|-------|
| **Screen** | Stock search index |
| **Route** | `/stocks` |
| **Component** | `frontend/app/stocks/page.tsx` |
| **Problem** | Discovery grid not tied to data universe or user prefs. |
| **Expected** | API-driven featured/trending or user watchlist highlights. |
| **Actual** | Static array of 8 symbols. |
| **Priority** | P2 |
| **Recommended fix** | `GET /market/featured` or screener preset; keep hardcode as fallback only. |

### FE-STK-002 — Financial analysis fetched on every tab

| Field | Value |
|-------|-------|
| **Screen** | Stock detail |
| **Route** | `/stocks/[exchange]/[symbol]` |
| **Component** | `page.tsx` (`useFinancialAnalysis` at root) |
| **Problem** | Unnecessary parallel load when user only views news tab. |
| **Expected** | Lazy fetch per tab or shared cache with `enabled: activeTab needs financials`. |
| **Actual** | Always-on query on mount. |
| **Priority** | P3 |
| **Recommended fix** | Split queries by tab with React Query `enabled` flags. |

### FE-STK-003 — Tab bar lacks accessibility roles

| Field | Value |
|-------|-------|
| **Screen** | Stock detail |
| **Route** | `/stocks/...` |
| **Component** | Tab `<nav>` buttons in `page.tsx` |
| **Problem** | Keyboard and screen-reader users lack tab semantics. |
| **Expected** | `role="tablist"`, `aria-selected`, arrow-key navigation. |
| **Actual** | Plain buttons. |
| **Priority** | P2 |
| **Recommended fix** | Adopt accessible tab pattern (Radix or manual ARIA) matching existing styles. |

---

## Financial presentation

### FE-FMT-001 — Inconsistent number locale for INR

| Field | Value |
|-------|-------|
| **Screen** | Fundamentals grid, compare, some charts |
| **Route** | `/stocks/...`, `/compare` |
| **Component** | `FinancialMetricsGrid.tsx`, `ComparisonTable.tsx` |
| **Problem** | Mixed `en-IN` vs default locale vs US grouping. |
| **Expected** | Use `preferredCurrency` / exchange rules consistently (₹ + `en-IN`). |
| **Actual** | `toLocaleString()` without locale in several formatters. |
| **Priority** | P2 |
| **Recommended fix** | Central `formatMoney(currency, locale)` util; wire prefs when **FE-PREF-002** fixed. |

### FE-DATA-001 — Compare shows extreme valuation multiples

| Field | Value |
|-------|-------|
| **Screen** | Compare |
| **Route** | `/compare` |
| **Component** | `ComparisonTable.tsx`, compare API |
| **Problem** | Trust erosion when metrics implausible (P0: INFY P/B). |
| **Expected** | Normalized multiples or explicit “data quality” warning. |
| **Actual** | Raw API values displayed. |
| **Priority** | P1 |
| **Recommended fix** | Backend normalization; frontend cap/warn when |multiple| > threshold. |

---

## Screener & compare

### FE-SCR-001 — Saved screens auth CRUD unverified in browser

| Field | Value |
|-------|-------|
| **Screen** | Saved screener strategies |
| **Route** | `/screener/saved` |
| **Component** | `app/screener/saved/page.tsx` |
| **Problem** | Cannot claim completeness without signed-in test. |
| **Expected** | List/create/update/delete works after refresh. |
| **Actual** | Code paths exist; **UNVERIFIED** this audit. |
| **Priority** | P1 |
| **Recommended fix** | Add E2E test or manual QA checklist item. |

### FE-CMP-001 — Export CSV no filename feedback

| Field | Value |
|-------|-------|
| **Screen** | Compare |
| **Route** | `/compare` |
| **Component** | `compare.ts` `exportComparisonCsv`, `compare/page.tsx` |
| **Problem** | Silent download may confuse users on mobile Safari. |
| **Expected** | Toast or explicit success message. |
| **Actual** | Client-side blob download only. |
| **Priority** | P3 |
| **Recommended fix** | Brief success toast consistent with screener save toast. |

---

## Research, copilot, valuation, risk

### FE-COP-001 — Copilot ask requires session not obvious

| Field | Value |
|-------|-------|
| **Screen** | Research Copilot |
| **Route** | `/copilot` |
| **Component** | `app/copilot/page.tsx` (`disabled={!activeId}`) |
| **Problem** | Ask button disabled with no inline reason. |
| **Expected** | Prompt “Create or select a session” when `activeId` null. |
| **Actual** | Disabled submit only. |
| **Priority** | P2 |
| **Recommended fix** | Inline helper text + auto-create on first ask optional. |

### FE-COP-002 — Delete session control easy to mis-click

| Field | Value |
|-------|-------|
| **Screen** | Copilot history |
| **Route** | `/copilot` |
| **Component** | `copilot/page.tsx` (small “Delete” text under each session) |
| **Problem** | Destructive action without confirm. |
| **Expected** | Confirm dialog or swipe-to-delete pattern. |
| **Actual** | Immediate `deleteCopilotSession`. |
| **Priority** | P2 |
| **Recommended fix** | `confirm()` or modal consistent with portfolio delete. |

### FE-UX-020 — Valuation studio lacks instrument search

| Field | Value |
|-------|-------|
| **Screen** | Valuation Studio |
| **Route** | `/valuation` |
| **Component** | `app/valuation/page.tsx` |
| **Problem** | Typo-prone symbol entry vs rest of app. |
| **Expected** | `InstrumentSearch` like market/copilot. |
| **Actual** | Raw text inputs. |
| **Priority** | P1 |
| **Recommended fix** | Embed `InstrumentSearch` and sync query params. |

### FE-BUG-020 — Valuation method toggle updates model without active id

| Field | Value |
|-------|-------|
| **Screen** | Valuation Studio |
| **Route** | `/valuation` |
| **Component** | `valuation/page.tsx` method buttons → `updateValuationModel(activeId, ...)` |
| **Problem** | Potential API error or noop when no model selected. |
| **Expected** | Method change only affects create form until model exists. |
| **Actual** | Calls update when `activeId` may be null. |
| **Priority** | P2 |
| **Recommended fix** | Guard `if (activeId)` before PATCH. |

### FE-UX-021 — Risk page no company picker or loading state

| Field | Value |
|-------|-------|
| **Screen** | Financial Red Flags |
| **Route** | `/risk` |
| **Component** | `app/risk/page.tsx` |
| **Problem** | Poor discoverability; blank flash on load. |
| **Expected** | `InstrumentSearch`, skeleton, empty state when zero flags. |
| **Actual** | Query params only; empty list renders empty grid silently. |
| **Priority** | P1 |
| **Recommended fix** | Mirror copilot header search; add loading + empty components. |

---

## Portfolio

### FE-PRT-001 — Portfolio intelligence TWR range fixed

| Field | Value |
|-------|-------|
| **Screen** | Portfolio intelligence tab |
| **Route** | `/portfolio/[portfolioId]` |
| **Component** | `PortfolioIntelligencePanel.tsx` |
| **Problem** | Label shows `TWR (1Y)` but user cannot change range on this tab. |
| **Expected** | Range selector aligned with performance tab. |
| **Actual** | `useState('1Y')` with no UI to change. |
| **Priority** | P2 |
| **Recommended fix** | Expose same range control as `PortfolioPerformanceChart`. |

### FE-PRT-002 — Broker accounts display-only

| Field | Value |
|-------|-------|
| **Screen** | Portfolio intelligence |
| **Route** | `/portfolio/[portfolioId]` |
| **Component** | `PortfolioIntelligencePanel.tsx` |
| **Problem** | Cannot add brokers despite API client. |
| **Expected** | Create broker form calling `createBroker`. |
| **Actual** | Shows count only. |
| **Priority** | P2 |
| **Recommended fix** | Small modal for broker CRUD using existing API. |

### FE-PRT-003 — Portfolio delete uses native confirm only

| Field | Value |
|-------|-------|
| **Screen** | Portfolio detail |
| **Route** | `/portfolio/[portfolioId]` |
| **Component** | `portfolio/[portfolioId]/page.tsx` |
| **Problem** | Inconsistent with app's modal design system. |
| **Expected** | Styled destructive modal. |
| **Actual** | `confirm()` browser dialog. |
| **Priority** | P3 |
| **Recommended fix** | Reuse delete modal pattern from watchlists. |

### FE-PRT-004 — Auth-gated portfolio redirect uses imperative router

| Field | Value |
|-------|-------|
| **Screen** | Portfolio detail |
| **Route** | `/portfolio/[portfolioId]` |
| **Component** | `page.tsx` (`router.push` in render when !auth) |
| **Problem** | React render-phase navigation warning risk. |
| **Expected** | `useEffect` redirect or shared `RequireAuth` wrapper. |
| **Actual** | Push during render returns `null`. |
| **Priority** | P2 |
| **Recommended fix** | Extract auth guard component used across protected pages. |

---

## Calendar

### FE-CAL-001 — Month view is not a calendar grid

| Field | Value |
|-------|-------|
| **Screen** | Investment Calendar |
| **Route** | `/calendar` |
| **Component** | `calendar/page.tsx` `motionMonthGrid` |
| **Problem** | “Month” toggle suggests calendar UX. |
| **Expected** | Week grid with empty days or clear “agenda by date” label. |
| **Actual** | Sorted date groups in 2-column list. |
| **Priority** | P2 |
| **Recommended fix** | Rename toggle to “Agenda” or implement true month grid. |

### FE-CAL-002 — Subscriptions/reminders promised in copy

| Field | Value |
|-------|-------|
| **Screen** | Investment Calendar |
| **Route** | `/calendar` |
| **Component** | `calendar/page.tsx` footer copy |
| **Problem** | Sets expectation for unbuilt settings flow. |
| **Expected** | Working reminder UI or remove copy. |
| **Actual** | “Sign in to manage event subscriptions and reminders from Settings.” — Settings has no reminders. |
| **Priority** | P1 |
| **Recommended fix** | Implement calendar reminders UI or soften copy. |

---

## Settings & preferences

### FE-PREF-001 — Theme preference not applied

| Field | Value |
|-------|-------|
| **Screen** | Preferences |
| **Route** | `/settings/preferences` |
| **Component** | `settings/preferences/page.tsx`, `app/layout.tsx` |
| **Problem** | User selection has no effect. |
| **Expected** | `class` on `<html>` or CSS variables for light/system. |
| **Actual** | Always dark gradient body. |
| **Priority** | P1 |
| **Recommended fix** | On prefs load, apply theme class in `AuthProvider` or layout effect. |

### FE-PREF-002 — Other preferences stored but unused

| Field | Value |
|-------|-------|
| **Screen** | Global |
| **Route** | All |
| **Component** | `useAuth` preferences vs consumers |
| **Problem** | `defaultExchange`, `preferredCurrency`, `preferredPeriod`, `defaultLandingPage`, `tableDensity` never read outside settings form. |
| **Expected** | Search default market, financial period default, compact tables, post-login landing. |
| **Actual** | Only saved to API. |
| **Priority** | P1 |
| **Recommended fix** | Context provider exposing prefs; consume in `InstrumentSearch`, stock period, tables. |

### FE-PREF-003 — Alert delivery toggles non-interactive

| Field | Value |
|-------|-------|
| **Screen** | Preferences |
| **Route** | `/settings/preferences` |
| **Component** | Static “Enabled” / “Disabled” spans |
| **Problem** | Looks like settings but is read-only marketing. |
| **Expected** | Wired to `updateAlertPreferences` or hidden until email implemented. |
| **Actual** | Hardcoded badges. |
| **Priority** | P1 |
| **Recommended fix** | Use `useAlertPreferences` / `useUpdateAlertPreferences` from `hooks/useNotifications.ts`. |

---

## Notifications & alerts

### FE-NOT-001 — Notification preferences only on inbox page

| Field | Value |
|-------|-------|
| **Screen** | Notifications |
| **Route** | `/notifications` |
| **Component** | `notifications/page.tsx` |
| **Problem** | No channel/category preference editing on inbox. |
| **Expected** | Link or panel to edit delivery preferences. |
| **Actual** | Filters only; prefs API unused. |
| **Priority** | P2 |
| **Recommended fix** | Same as **FE-PREF-003**. |

### FE-ALT-001 — Icon-only favorite on quote card a11y

| Field | Value |
|-------|-------|
| **Screen** | Market quote |
| **Route** | `/market` |
| **Component** | `QuoteCard.tsx` favorite button |
| **Problem** | Screen readers get `title` only. |
| **Expected** | `aria-label` describing action. |
| **Actual** | `title` attribute only. |
| **Priority** | P2 |
| **Recommended fix** | `aria-label={isFavorite ? 'Remove favorite' : 'Add favorite'}`. |

---

## Missing product surfaces

### FE-MISS-001 — No mutual fund / ETF screens

| Field | Value |
|-------|-------|
| **Screen** | *(none)* |
| **Route** | — |
| **Component** | — |
| **Problem** | Audit scope includes MF/ETFs; no UI. |
| **Expected** | Discovery and detail for MF/ETF instruments. |
| **Actual** | Not implemented. |
| **Priority** | P1 |
| **Recommended fix** | Product scoping; depend on NAV provider (see 05-missing-features). |

### FE-MISS-002 — No admin dashboard

| Field | Value |
|-------|-------|
| **Screen** | *(none)* |
| **Route** | — |
| **Component** | — |
| **Problem** | Ingestion/admin APIs invisible to operators. |
| **Expected** | Protected admin UI for jobs and data quality. |
| **Actual** | Not implemented. |
| **Priority** | P2 |
| **Recommended fix** | Admin app or `/admin` section with role check. |

---

## Responsive & mobile

### FE-RES-001 — Authenticated mobile CRUD not verified

| Field | Value |
|-------|-------|
| **Screen** | Portfolio, watchlists, alerts |
| **Route** | Multiple |
| **Component** | Various modals/tables |
| **Problem** | P0 verified public mobile nav only. |
| **Expected** | Modals and tables usable at 390px. |
| **Actual** | **UNVERIFIED**. |
| **Priority** | P1 |
| **Recommended fix** | Mobile QA pass on create trade, add watchlist, create alert. |

### FE-RES-002 — Wide comparison tables horizontal scroll only

| Field | Value |
|-------|-------|
| **Screen** | Compare |
| **Route** | `/compare` |
| **Component** | `ComparisonTable.tsx` |
| **Problem** | Many columns hard to use on phone. |
| **Expected** | Sticky first column or card layout on `sm`. |
| **Actual** | Overflow scroll. |
| **Priority** | P2 |
| **Recommended fix** | Responsive card mode below `md` breakpoint. |

---

## Issue summary

| Priority | Count |
|----------|------:|
| P0 | 0 |
| P1 | 14 |
| P2 | 20 |
| P3 | 5 |
| **Total** | **39** |

*(See [10-frontend-integration-gaps.md](./10-frontend-integration-gaps.md) for API-level issues **FE-INT-***.)*