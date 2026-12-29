# Frontend ↔ Backend Mapping

**Audit date:** 2025-12-29  
**Auth:** No `frontend/middleware.ts`. Protected pages use client gates (`useAuth`) before calling APIs. Backend enforces `requireAuth` on private routes.

**API base:** `NEXT_PUBLIC_API_URL` + `/api/v1/...`

---

## Connectivity matrix

| Route | Primary API client | Endpoints (verified in `backend/src/routes`) | Contract notes | Mock / hardcoded | UI gaps |
|-------|-------------------|-----------------------------------------------|----------------|------------------|---------|
| `/` | `health`, `market` (components) | `GET /health`, `GET /market/overview`, `GET /market/providers` | OK | Featured narrative only | Health is liveness not readiness |
| `/dashboard` | — | — | N/A | **Placeholder only** | Entire page non-functional |
| `/market` | `useMarket`, favorites | overview, search, quote, history, favorites | OK | Default symbol `RELIANCE`/`NSE` in state | — |
| `/stocks` | `InstrumentSearch` | `GET /stocks/search` | OK | Featured links curated | — |
| `/stocks/[ex]/[sym]` | hooks + many components | quote, profile, performance, financial/*, news, announcements, history, instruments, risk, valuation-history | OK | — | Risk/valuation use child components; heavy parallel fetch |
| `/news` | `getMarketNews` | `GET /news` | OK | — | Summarize via detail navigation |
| `/announcements` | `getAnnouncements` | `GET /announcements` | OK | — | — |
| `/announcements/[id]` | `getAnnouncementDetail`, `summarizeAnnouncement` | `GET /announcements/:id`, `GET .../summarize` | OK | — | — |
| `/screener` | `screener`, `favorites` | metrics, run, saved (deep link), `POST /ai/screener/interpret` | Fixed prior `schemaVersion` issue (per P0 audit) | — | Save requires auth (modal) |
| `/screener/saved` | `screener` | saved CRUD | OK | — | Auth gate |
| `/compare` | `compare` + children | `POST /compare`, benchmarks, history, `POST /ai/comparison-analysis` | OK | — | AI panel optional |
| `/compare/saved` | `compare` | saved CRUD | OK | — | Auth gate |
| `/research` | `useResearch`, `requestResearch` | projects CRUD, `POST /ai/research` | OK | — | Create redirects unauth to login |
| `/research/templates` | `fetchTemplates` | `GET /research/templates` | OK | — | Auth gate |
| `/research/[id]` | hooks + `downloadPdf/Csv` | research subtree | OK | — | Auth gate |
| `/research/.../reports/[id]` | hooks | report CRUD, generate, refresh | OK | — | Auth gate |
| `/copilot` | `phase4`, financial, news, compare | copilot sessions/messages/documents, quarterly, risk summary, financial analysis, announcements, peers | OK | Local session UI state | Copilot backend-only routes (bull-bear, explain) not linked |
| `/risk` | `phase4` | `GET /risk/company/:id`, `POST .../evaluate` | OK | Default `RELIANCE` query defaults | **No auth** on page (API is public for read/evaluate) |
| `/valuation` | `phase4` | valuation models lifecycle + calculate/sensitivity/scenarios | OK | Symbol/exchange text fields | No instrument picker |
| `/calendar` | `phase5` | `GET /calendar/events` | OK | — | Subscriptions/reminders API unused; ingest only documented in copy |
| `/portfolio` | `usePortfolio` | full `/portfolios` CRUD + summary | OK | — | Auth gate |
| `/portfolio/[id]` | `usePortfolio`, `phase4`, `PortfolioIntelligencePanel` | portfolio + `phase5` xirr/twr/risk/tax/dividends/brokers + `getRiskSummary` | Partial OpenAPI docs for phase5 | — | Intelligence tab; broker UI partial |
| `/watchlists` | `watchlists` | watchlist CRUD + watchlist-news | OK | — | Auth gate |
| `/watchlists/[id]` | watchlists, favorites, market | watchlist items + search | OK | — | Auth gate |
| `/favorites` | `favorites` | favorites CRUD | OK | — | Auth gate |
| `/alerts` | `useAlerts` + modals | alerts CRUD, preview, evaluate | OK | — | Auth gate |
| `/notifications` | `useNotifications` | notifications + preferences | OK | — | Auth gate |
| `/login` | `useAuth` | `POST /auth/login` | OK | `redirect` query honored (relative) | — |
| `/register` | `useAuth` | `POST /auth/register` | OK | Always routes to `/watchlists` | Ignores `redirect` |
| `/forgot-password` | `forgotPassword` | `POST /auth/forgot-password` | OK | — | Email delivery UNVERIFIED |
| `/reset-password` | `resetPassword` | `POST /auth/reset-password` | OK | — | Token path UNVERIFIED |
| `/settings/profile` | `useAuth` | `PATCH /users/me` | OK | — | Auth gate |
| `/settings/preferences` | `useAuth` | `PATCH /users/me/preferences` | OK | — | Auth gate |
| `/settings/security` | `useAuth` | `DELETE /users/me` | OK | Typed confirmation | Delete not browser-tested |

---

## API modules → HTTP (frontend `services/api`)

| Module | Functions | Backend prefix | Auth pattern |
|--------|-----------|----------------|--------------|
| `client.ts` | token/session helpers | — | Bearer injection |
| `auth.ts` | register/login/session/users | `/auth`, `/users/me` | Mixed |
| `health.ts` | `getHealth` | `/health` | Public |
| `market.ts` | search, quote, history, overview | `/stocks`, `/market` | Public |
| `stocks.ts` | profile, performance, shareholding, corp actions, resolve | `/stocks` | Public |
| `instruments.ts` | canonical search, quote, freshness | `/instruments`, `/data` | Public |
| `financial.ts` | analysis, health, segments, valuation history | `/financial` | Public |
| `news.ts` | news, announcements, summarize, watchlist-news | `/news`, `/announcements`, `/users` | Mixed |
| `watchlists.ts` | CRUD + items | `/watchlists` | Auth |
| `favorites.ts` | list/add/remove | `/favorites` | Auth |
| `portfolio.ts` | core ledger | `/portfolios` | Auth |
| `phase5.ts` | xirr, twr, risk, tax, dividends, brokers, calendar | `/portfolios`, `/calendar` | Auth except calendar events list (backend public) |
| `phase4.ts` | copilot, risk, valuation | `/copilot`, `/risk`, `/valuation` | Copilot/valuation models auth; risk GET/POST public |
| `screener.ts` | run, saved, AI interpret | `/screener`, `/ai/screener` | Saved auth |
| `compare.ts` | compare, saved, AI | `/compare`, `/ai` | Saved auth |
| `research.ts` | projects, reports, exports | `/research` | Auth |
| `alerts.ts` | rules + preview | `/alerts` | Auth |
| `notifications.ts` | inbox + prefs | `/notifications` | Auth |

---

## Endpoint existence verification

| Frontend call | Registered in `backend/src/routes/index.ts`? | OpenAPI (`openapi.ts`)? | Notes |
|---------------|---------------------------------------------|-------------------------|-------|
| Phase 5 portfolio analytics (11 routes) | Yes (`portfolioRoutes.ts`) | **No** (fails `apiContract.test.ts`) | Drift |
| Calendar routes | Yes (`calendarRoutes.ts`) | **No** | Also missing from `routeInventory.ts` `ROUTER_MOUNTS` |
| Valuation calculate/sensitivity/scenarios | Yes | Partial (check spec) | Wired from `/valuation` page |
| Admin `/admin/*` | Yes | Documented | No frontend consumer |
| Instruments `/instruments/*` | Yes | Documented | Used via hooks, not all pages |

---

## Disconnected or weakly connected UI

| Location | Control | Issue |
|----------|---------|-------|
| `/dashboard` | All | No API; placeholder |
| `/calendar` | Subscriptions / reminders | APIs exist (`phase5.ts`); page does not call them |
| `/calendar` | Ingest | `GET /calendar/events/ingest/:symbol` — no button |
| `SiteHeader` | Dashboard link | **Absent** (dashboard orphaned at `/dashboard`) |
| Copilot | bull-bear, explain, risk analysis routes | Backend only |
| Stock detail | Canonical instrument | Optional; legacy stock paths still primary |
| Portfolio | `tax/lots`, `import/reconciliation`, `holdings/consolidated` | Backend only |
| Settings | Calendar reminders | Referenced in calendar copy; not implemented |

---

## Loading / empty / error patterns (summary)

| Pattern | Coverage |
|---------|----------|
| Auth loading skeleton on protected routes | Common |
| Sign-in gate vs conflating error with empty | Improved for compare saved / research (per P0 audit) |
| Public market/news/screener/compare error banners | Present |
| `ApiClientError` handling on auth forms | Present |
| Empty states after successful auth load | Present on lists; **browser re-verification not repeated this audit** |

---

## `companyId` conventions (compatibility risk)

| Surface | Identifier format | Example |
|---------|-------------------|---------|
| Risk (`phase4`) | `EXCHANGE:SYMBOL` | `NSE:RELIANCE` |
| Valuation inputs | `symbol` path + `exchange` query | `/valuation/company/RELIANCE/financial-inputs?exchange=NSE` |
| Copilot sessions | symbol + exchange fields | Separate columns |
| Portfolio risk on holdings | `getRiskSummary` per `exchange:symbol` | Matches risk API |

Frontend must continue normalizing; mismatches cause 404 or empty risk on valuation vs copilot jumps.

---

## Navigation

Primary nav (`SiteHeader.tsx`): Stocks, Markets, Calendar, News, Announcements, Screener, Compare, Research, Copilot, Risk, Valuation; authenticated users also see Portfolio, Watchlists, Favorites, Alerts, Notifications. **Dashboard not linked.**

Mobile: hamburger menu added (per P0 audit); authenticated CRUD on mobile not re-tested here.