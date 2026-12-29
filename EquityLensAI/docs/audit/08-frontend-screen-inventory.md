# EquityLensAI — Frontend Screen Inventory

**Date:** 2026-12-29  
**Source of truth:** `frontend/app/**/page.tsx` plus layout shell.  
**Audit companion:** [07-frontend-functionality-audit.md](./07-frontend-functionality-audit.md)

Status key: `USABLE_WITH_GAPS` · `PARTIAL` · `GATE_ONLY` · `PLACEHOLDER` · `MISSING` · `COMPLETE` (none)

Browser column: `Live` = exercised this pass; `Gate` = unauthenticated gate only; `Source` = code review only.

---

## 1. Route inventory

| # | Screen | Route | Page file | Auth | Data source | Browser | Status |
|---|---|---|---|---|---|---|---|
| 1 | Home | `/` | `frontend/app/page.tsx` | Public | `/health`, `/market/overview`, `/market/providers` | Live | `USABLE_WITH_GAPS` |
| 2 | Dashboard | `/dashboard` | `frontend/app/dashboard/page.tsx` | Public | None | Live | `PLACEHOLDER` |
| 3 | Login | `/login` | `frontend/app/login/page.tsx` | Public | `POST /auth/login` | Live | `USABLE_WITH_GAPS` |
| 4 | Register | `/register` | `frontend/app/register/page.tsx` | Public | `POST /auth/register` | Live form | `PARTIAL` |
| 5 | Forgot password | `/forgot-password` | `frontend/app/forgot-password/page.tsx` | Public | `POST /auth/forgot-password` | Live form | `USABLE_WITH_GAPS` |
| 6 | Reset password | `/reset-password` | `frontend/app/reset-password/page.tsx` | Public | `POST /auth/reset-password` | Live missing-token | `USABLE_WITH_GAPS` |
| 7 | Market overview | `/market` | `frontend/app/market/page.tsx` | Public | `/market/overview`, `/stocks/quote`, `/stocks/history`, `/market/instruments/search` | Live | `USABLE_WITH_GAPS` |
| 8 | Stock search | `/stocks` | `frontend/app/stocks/page.tsx` | Public | `/stocks/search` | Live | `USABLE_WITH_GAPS` |
| 9 | Stock detail | `/stocks/[exchange]/[symbol]` | `frontend/app/stocks/[exchange]/[symbol]/page.tsx` | Public + gated actions | Quote, history, financials, ratios, news, announcements, research, shareholding | Live RELIANCE | `USABLE_WITH_GAPS` |
| 10 | Calendar | `/calendar` | `frontend/app/calendar/page.tsx` | Public | `GET /calendar/events` | Live | `PARTIAL` |
| 11 | News | `/news` | `frontend/app/news/page.tsx` | Public | `GET /news`, `GET /news/freshness` | Live | `USABLE_WITH_GAPS` |
| 12 | Announcements | `/announcements` | `frontend/app/announcements/page.tsx` | Public | `GET /announcements`, freshness | Live | `USABLE_WITH_GAPS` |
| 13 | Announcement detail | `/announcements/[id]` | `frontend/app/announcements/[id]/page.tsx` | Public + gated summarize | `GET /announcements/:id`, summarize | Live | `USABLE_WITH_GAPS` |
| 14 | Screener | `/screener` | `frontend/app/screener/page.tsx` | Public run; save gated | `POST /screener/run`, fields, screens | Live run + Next | `PARTIAL` |
| 15 | Saved screens | `/screener/saved` | `frontend/app/screener/saved/page.tsx` | Auth | `/screener/screens` | Gate | `GATE_ONLY` |
| 16 | Compare | `/compare` | `frontend/app/compare/page.tsx` | Public run; save gated | `POST /compare`, history, AI | Live TCS/INFY | `USABLE_WITH_GAPS` |
| 17 | Saved comparisons | `/compare/saved` | `frontend/app/compare/saved/page.tsx` | Auth | `/compare/saved` | Gate | `GATE_ONLY` |
| 18 | Research workbench | `/research` | `frontend/app/research/page.tsx` | Mixed | `/research/projects`, `/research/fundamentals/:symbol` | Live | `PARTIAL` |
| 19 | Research templates | `/research/templates` | `frontend/app/research/templates/page.tsx` | Auth | `/research/templates` | Gate | `PARTIAL` |
| 20 | Research workspace | `/research/[researchId]` | `frontend/app/research/[researchId]/page.tsx` | Auth | Project, notes, evidence, AI, reports | Gate | `GATE_ONLY` |
| 21 | Report editor | `/research/[researchId]/reports/[reportId]` | `frontend/app/research/[researchId]/reports/[reportId]/page.tsx` | Auth | Reports, versions, notes, evidence | Gate | `GATE_ONLY` |
| 22 | AI copilot | `/copilot` | `frontend/app/copilot/page.tsx` | Mixed | `/ai/research`, `/ai/sessions`, financials, risk, peers | Live logged-out | `PARTIAL` |
| 23 | Risk | `/risk` | `frontend/app/risk/page.tsx` | Public | `/risk/company/:id/summary` | Live failure | `PARTIAL` |
| 24 | Valuation | `/valuation` | `frontend/app/valuation/page.tsx` | Mixed | `/valuation/company/:id/inputs`, models | Live inputs | `PARTIAL` |
| 25 | Portfolios | `/portfolio` | `frontend/app/portfolio/page.tsx` | Auth | `/portfolios` | Gate | `GATE_ONLY` |
| 26 | Portfolio detail | `/portfolio/[portfolioId]` | `frontend/app/portfolio/[portfolioId]/page.tsx` | Auth | Holdings, transactions, intelligence | Gate | `GATE_ONLY` |
| 27 | Watchlists | `/watchlists` | `frontend/app/watchlists/page.tsx` | Auth | `/watchlists` | Gate | `GATE_ONLY` |
| 28 | Watchlist detail | `/watchlists/[watchlistId]` | `frontend/app/watchlists/[watchlistId]/page.tsx` | Auth | Items, quotes, news | Gate | `GATE_ONLY` |
| 29 | Favorites | `/favorites` | `frontend/app/favorites/page.tsx` | Auth | `/favorites`, quotes | Gate | `GATE_ONLY` |
| 30 | Alerts | `/alerts` | `frontend/app/alerts/page.tsx` | Auth | `/alerts` | Gate | `GATE_ONLY` |
| 31 | Notifications | `/notifications` | `frontend/app/notifications/page.tsx` | Auth | `/notifications` | Gate | `GATE_ONLY` |
| 32 | Profile | `/settings/profile` | `frontend/app/settings/profile/page.tsx` | Auth | `/users/profile` | Gate | `GATE_ONLY` |
| 33 | Preferences | `/settings/preferences` | `frontend/app/settings/preferences/page.tsx` | Auth | `/users/preferences` | Gate | `PARTIAL` |
| 34 | Security | `/settings/security` | `frontend/app/settings/security/page.tsx` | Auth | `/auth/delete-account` | Gate | `GATE_ONLY` |
| 35 | App shell | all | `frontend/app/layout.tsx`, `SiteHeader.tsx`, `SiteFooter.tsx` | Mixed | Auth context | Live | `PARTIAL` |

---

## 2. Requested surfaces with no dedicated screen

| Requested surface | Inventory result | Nearest existing UI |
|---|---|---|
| Financial statements | Embedded on stock detail tabs, not a standalone route | `/stocks/[exchange]/[symbol]` Financials tab |
| Financial ratios | Embedded on stock detail | Overview / Financials tabs |
| Corporate actions | Embedded on stock detail tab | Stock detail Corporate Actions tab |
| Mutual funds | No route; NAV blocked on provider | Portfolio holdings only if user records MF symbols |
| ETFs | No route | Portfolio allocation label “ETFs & Funds”; stock pages for listed ETFs |
| Administrative dashboards | No `/admin` route | Backend `/admin/*` only |
| `not-found` / `error` / `loading` routes | No `not-found.tsx`, `error.tsx`, or `loading.tsx` | Default Next.js fallbacks |

---

## 3. Interaction inventory by screen

### 3.1 Authentication

| Screen | Controls | Observed |
|---|---|---|
| `/login` | Email, password, show/hide, submit, register/forgot links | Required fields, submitting, invalid credentials work. Toggle unnamed. |
| `/register` | Email, password, confirm, show/hide, submit | Form renders. Success redirect ignores `?redirect=`. |
| `/forgot-password` | Email, submit | Form renders. Delivery unverified. |
| `/reset-password` | New/confirm password, submit | Missing token warning; submit disabled. |

### 3.2 Market and discovery

| Screen | Controls | Observed |
|---|---|---|
| `/` | Market terminal link, NSE/US switcher | Overview loads. |
| `/market` | NSE/US, search, range buttons, chart | Real quotes/history. Search has no BSE. |
| `/stocks` | Search, featured links | Featured RELIANCE/TCS/INFY/HDFCBANK/ICICIBANK. |
| Stock detail | Search, ranges, tabs, favorite, watchlist, AI | Tabs switch. Favorite/watchlist gated. |

### 3.3 Research tools

| Screen | Controls | Observed |
|---|---|---|
| `/screener` | Filters, sort, run, pagination, CSV, save | Run works. Next stays on page 1. |
| `/compare` | Symbol chips, period, scope, intervals, export, AI, save | Table works. Save ungated. |
| `/calendar` | List/Month, Previous/Next | Navigation works. Events empty. |
| `/news` | Category, Load More | Category works. Earnings empty. |
| `/announcements` | Exchange, category | Feed loads. |

### 3.4 Analysis

| Screen | Controls | Observed |
|---|---|---|
| `/copilot` | Symbol, presets, ask, sessions, quarterly | Logged-out one-shot works. Ratios unformatted. |
| `/risk` | Symbol, Re-evaluate | Live persistence error. No loading UI. |
| `/valuation` | Symbol, create, sensitivity, scenarios | Inputs load unformatted. Sensitivity no-ops signed out. |
| `/research` | New project, quick lookup | Lookup works. Project list error unhandled. |

### 3.5 Authenticated product (gate only this pass)

| Screen | Intended controls | Gate observed |
|---|---|---|
| `/portfolio` | Create, select, delete | Sign-in required |
| `/portfolio/[id]` | Holdings, transactions, CSV, intelligence | Redirect to login with return path |
| `/watchlists` | Create, rename, delete | Sign-in required |
| `/watchlists/[id]` | Add/remove, reorder, quotes, news | Redirect to login |
| `/favorites` | Remove, view chart | Sign-in required |
| `/alerts` | Create, toggle, evaluate, delete | Sign-in required |
| `/notifications` | Filters, mark read, delete | Sign-in required |
| `/screener/saved` | Run, edit, delete | Sign-in required |
| `/compare/saved` | Open, delete | Sign-in required |
| `/research/*` | Projects, notes, evidence, reports | Sign-in required |
| `/settings/*` | Profile, preferences, delete account | Sign-in required |

---

## 4. Data-state inventory

| Screen | Loading | Empty | Error | Stale / freshness |
|---|---|---|---|---|
| `/` | Health pending | N/A | Health error | Index Live label after hours |
| `/dashboard` | None | Placeholder copy | None | N/A |
| `/market` | Query loading | Honest breadth/FII | Provider error | Live after hours |
| Stock detail | Quote/financials loading | Honest shareholding/segments | Quote/financials error + retry | Live after hours; observed vs retrieved shown |
| `/calendar` | Loading copy | Empty + ingest API path | Error copy | N/A |
| `/news` | Loading | Category empty | Error | “Live Verified Feed” at 5d |
| `/announcements` | Loading | Filter empty | Error | Official feed, last retrieved 24 Dec |
| `/screener` | Running | No matches | Run error | N/A |
| `/compare` | Comparing | Need 2 symbols | Compare error | Warnings for mixed FX |
| `/risk` | **Missing** | N/A | Persistence error shown | N/A |
| `/valuation` | **Missing** | Unavailable inputs | Partial | N/A |
| `/copilot` | Snapshot loading | Peers/risk unavailable | Snapshot error | N/A |
| `/research` | Projects loading | Unauth/empty copy | **Missing list error** | N/A |
| Auth pages | Submitting | N/A | Credential/token errors | N/A |
| Protected product | Varies in source | Varies in source | Varies in source | Not browser-verified signed in |

---

## 5. Navigation inventory

Primary header links: Home, Stocks, Market, Calendar, News, Announcements, Screener, Compare, Research, Copilot, Risk, Valuation.

Account dropdown (signed in): Watchlists, Favorites, Portfolios, Alerts, Notifications, Saved Screens, Profile, Preferences, Security.

Not in header: `/dashboard`, `/compare/saved`, `/screener/saved` (saved screens only in account menu), `/login` as a primary nav item (Sign In button instead).

Footer: product/account links plus research disclaimer.

---

## 6. Completeness statement

Every discovered route is listed above. No listed screen meets the complete bar defined in the functionality audit. Authenticated screens remain unverified beyond their sign-in gates.
