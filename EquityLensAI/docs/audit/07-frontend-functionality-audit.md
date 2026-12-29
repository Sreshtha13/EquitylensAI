# EquityLensAI — Frontend Functionality Audit

**Audit date:** 2025-12-29 (IST)  
**Scope:** All 34 Next.js App Router pages under `frontend/app/**/page.tsx`, shared layout/components, `services/api/*`, and hooks.  
**Baseline:** [01-complete-repository-audit.md](./01-complete-repository-audit.md), [03-frontend-backend-mapping.md](./03-frontend-backend-mapping.md), [P0_FRONTEND_ROUTE_AUDIT.md](./P0_FRONTEND_ROUTE_AUDIT.md) (browser pass 2026-12-24).  
**Mode:** Audit-only — no application source modified.

---

## 1. Methodology

| Step | What was done |
|------|----------------|
| Route enumeration | Confirmed 34 `page.tsx` routes via filesystem and `.next/types/routes.d.ts` |
| Interaction review | Traced onClick handlers, forms, modals, tabs, exports in page and child components |
| API wiring | Mapped each screen to `frontend/services/api/*` and cross-checked `backend/src/routes` |
| State patterns | Reviewed React Query usage, auth gates (`useAuth`), loading / empty / error UI in source |
| UX / a11y | Spot-checked `aria-*`, responsive classes (`md:`, `sm:`), preference application |
| Live browser | **Not re-run** in this pass; P0 route audit + code review only. Authenticated CRUD marked **UNVERIFIED** unless backend tests imply contract. |
| Automated frontend tests | **None** (`frontend/package.json` has no test script; confirmed in 01-audit) |

**Completion rule used here:** A screen is **not complete** if it only renders. It must have working interactions, correct API integration, and appropriate loading, empty, error, and validation behaviour — or be explicitly documented as placeholder / blocked.

---

## 2. Executive summary

| Metric | Value |
|--------|------:|
| Total routes | 34 |
| Routes with real API integration | 31 |
| Placeholder / non-functional routes | 1 (`/dashboard`) |
| Product areas with **no** frontend route | 2 (admin ingestion console, mutual funds / ETFs) |
| Screens assessed **functionally strong** (public market/research paths) | 12 |
| Screens **partial** (auth-gated CRUD, Phase 4/5 gaps, preference drift) | 18 |
| Screens **non-functional** | 1 |
| Documented issues (09 + 10) | 47 |

**Strengths**

- Cohesive dark design system across pages (`globals.css`, Tailwind, shared `PageShell` / header).
- Public market, stock detail, news, announcements, screener (run), and compare flows are wired to live APIs with visible error and empty handling in source.
- Stock detail page is the richest surface: tabs for financials, ratios, valuation, corporate actions, risk, and embedded AI research.
- Phase 4 routes (`/copilot`, `/risk`, `/valuation`) exist and call `phase4.ts` backends.

**Systemic gaps**

- No Next.js `middleware.ts` — protection is client-side only (API still enforces JWT).
- User preferences persist to API but **do not drive** global UI (theme, currency, landing page, table density).
- Phase 5 calendar subscriptions/reminders and several portfolio analytics endpoints have **API clients with zero UI consumers**.
- Quote / index **freshness** can show `live` while observations are stale (P0 browser evidence; code uses backend `freshness` enum without session calendar).
- **Zero** frontend automated tests; regression risk on every release.

---

## 3. Maturity by product area

| Product area | Route(s) | Integration | Interactions | Overall |
|--------------|----------|-------------|--------------|---------|
| Authentication | `/login`, `/register`, `/forgot-password`, `/reset-password` | Real `/auth`, `/users` | Forms + validation | **PARTIAL** (register redirect; email E2E unverified) |
| Dashboard | `/dashboard` | None | None | **UI_ONLY** |
| Home / health | `/` | `/health`, market overview | CTA, overview bar | **PARTIAL** (liveness-only health) |
| Market overview | `/market` | Market APIs | Search, quote, candles, NSE/US | **FUNCTIONAL_PUBLIC** |
| Stock discovery | `/stocks` | Search API + **hardcoded** featured list | Search, links | **PARTIAL** |
| Stock detail | `/stocks/[ex]/[sym]` | Many parallel APIs | Tabs, chart, modals, AI | **FUNCTIONAL_PUBLIC** (auth actions unverified) |
| Financial statements / ratios | Stock tabs + `/research` quick lookup | `/financial` | Period toggles, tables | **FUNCTIONAL_PUBLIC** |
| Screener | `/screener`, `/screener/saved` | `/screener`, `/ai/screener/interpret` | Run, save, templates | **PARTIAL** (saved CRUD unverified signed-in) |
| Compare | `/compare`, `/compare/saved` | `/compare`, AI | Period, export, save | **FUNCTIONAL_PUBLIC** (data-quality risk on multiples) |
| Research workbench | `/research/*` | `/research`, `/ai/research` | Projects, reports, exports | **PARTIAL** (auth CRUD unverified) |
| AI copilot | `/copilot` | `/copilot`, financial, news | Sessions, ask, docs | **PARTIAL** (extended analysis routes unused) |
| Valuation | `/valuation` + stock tab | `/valuation` | Models, sensitivity | **PARTIAL** (no instrument picker; auth for models) |
| Risk | `/risk` + stock tab | `/risk` | Re-evaluate | **PARTIAL** (no company picker; shallow empty state) |
| Portfolio | `/portfolio`, `/portfolio/[id]` | `/portfolios`, phase5, risk | Tabs, CSV, trades | **PARTIAL** (intelligence tab read-only; brokers UI thin) |
| Watchlists / favorites | `/watchlists/*`, `/favorites` | CRUD APIs | Gates, modals | **PARTIAL** (persistence unverified) |
| Alerts / notifications | `/alerts`, `/notifications` | `/alerts`, `/notifications` | CRUD, filters | **PARTIAL** (alert **preferences** API unused in UI) |
| News / announcements | `/news`, `/announcements`, `/announcements/[id]` | News APIs | Filters, summarize | **FUNCTIONAL_PUBLIC** |
| Corporate actions | Stock tab, calendar | Stocks + calendar | Timeline, list/month views | **PARTIAL** (calendar subs/reminders missing) |
| Investment calendar | `/calendar` | `GET /calendar/events` only | List/month, paging months | **PARTIAL** |
| Profile / settings | `/settings/*` | `/users/me` | Profile, prefs, delete | **PARTIAL** (prefs cosmetic; delete unverified) |
| Mutual funds / ETFs | — | — | — | **NOT_STARTED** |
| Admin dashboards | — | `/admin/*` | — | **NOT_STARTED** |

---

## 4. Screen-by-screen assessment

### 4.1 Authentication

#### `/login` — Sign In  
- **Files:** `app/login/page.tsx`, `hooks/useAuth.ts`, `services/api/auth.ts`  
- **API:** `POST /auth/login`  
- **Works:** Email/password required, submitting state, `ApiClientError` messages, safe `redirect` query (relative paths only).  
- **Gaps:** No MFA; session refresh behaviour not audited in UI.  
- **Verdict:** **Functional** for core login; post-login redirect depends on query defaulting to `/watchlists`.

#### `/register` — Create Account  
- **Works:** Registration, verification-pending state, password visibility toggle.  
- **Gaps:** Ignores `redirect` query (always `/watchlists` on immediate success) — see **FE-REG-001** in [09-ui-ux-issues.md](./09-ui-ux-issues.md).  
- **Verdict:** **Partial**.

#### `/forgot-password`, `/reset-password`  
- **API:** `POST /auth/forgot-password`, `POST /auth/reset-password`  
- **Works:** Form validation, missing-token disable on reset.  
- **Gaps:** Live email and recovery token completion **UNVERIFIED**.  
- **Verdict:** **Partial**.

---

### 4.2 Dashboard & home

#### `/dashboard`  
- **API:** None  
- **Copy:** “Coming in the next phase.”  
- **Nav:** Not linked from `SiteHeader.tsx` (orphan route).  
- **Verdict:** **UI_ONLY — not complete.**

#### `/` — Home  
- **Components:** `MarketOverviewBar`, `ApiStatus`  
- **API:** `GET /health`, `GET /market/overview`, providers  
- **Works:** Market CTA, overview indices, provider chips.  
- **Gaps:** Health is **liveness** only (`getHealth` → `/api/v1/health`), not readiness/DB; hero copy claims “Live Market Data Active” unconditionally.  
- **Verdict:** **Partial**.

---

### 4.3 Market & discovery

#### `/market`  
- **API:** Overview, search, quote, history  
- **Works:** NSE/US toggle, instrument search, `QuoteCard` with favorite star, `HistoricalCandles`, breadth/FII-DII **honest unavailable** cards when API reports so.  
- **Gaps:** Default symbol hardcoded `RELIANCE`/`NSE`; freshness labelling — **FE-FRESH-001**.  
- **Verdict:** **Functional (public)** per P0 audit + code review.

#### `/stocks`  
- **API:** `InstrumentSearch` → `/stocks/search`  
- **Works:** Debounced search, navigation to detail.  
- **Gaps:** Featured grid is **static** array in `page.tsx` (not API-driven).  
- **Verdict:** **Partial** (discovery complete via search; featured is curated hardcode).

#### `/stocks/[exchange]/[symbol]` — Stock detail  
- **API:** Quote (canonical + legacy), profile, financial analysis, news, announcements, shareholding, corp actions, segments, valuation history, risk, instruments freshness  
- **Works:** Ten tabs; period toggle (`annual`/`quarterly`/`ttm`); `DataFreshnessBanner`; modals for watchlist/favorite/alert/portfolio from `StockHeader`; links to `/valuation`, `/copilot`, `/risk`.  
- **Gaps:** Financial fetch runs on mount regardless of active tab (performance); auth-gated header actions not browser-verified; `preferredCurrency` user pref not applied to formatting.  
- **Verdict:** **Functional (public)** with **partial** auth and prefs.

---

### 4.4 Financials, screener, compare

#### Financial statements & ratios (stock tabs + research quick lookup)  
- **Components:** `FinancialStatementsTable`, `FinancialMetricsGrid`, `FinancialTrendChart`, `HealthScoreCard`  
- **Works:** Statement type tabs, period sync with page-level period, formula tooltips in metrics grid, missing-data messages.  
- **Gaps:** `FinancialMetricsGrid` uses `toLocaleString()` without consistent `en-IN` for INR — **FE-FMT-001**.  
- **Verdict:** **Functional (public)** when upstream Yahoo/financial API succeeds.

#### `/screener`  
- **API:** Metrics catalog, `POST /screener/run`, `POST /ai/screener/interpret`, saved screens (modal)  
- **Works:** Filter builder, templates modal, NL interpret, pagination sort in results table, favorites toggle in results (auth).  
- **Gaps:** `POST /ai/screener` one-shot not exposed as separate control — **FE-INT-010**.  
- **Verdict:** **Functional (public run)** per P0 post-fix.

#### `/screener/saved`  
- **Works:** Auth gate, list, rename modal, duplicate, delete, deep link to `/screener?...`  
- **Gaps:** Signed-in CRUD **UNVERIFIED** in browser this audit.  
- **Verdict:** **Partial**.

#### `/compare`, `/compare/saved`  
- **Works:** Up to N symbols, period/scope toggles, `exportComparisonCsv`, AI panel, save modal, saved list with duplicate/delete/open.  
- **Gaps:** Extreme multiples for some symbols (INFY P/B) — data quality **FE-DATA-001**; saved auth CRUD unverified.  
- **Verdict:** **Functional (public compare)** / **partial (saved)**.

---

### 4.5 Research, copilot, valuation, risk

#### `/research` (+ templates, `[researchId]`, reports)  
- **API:** Full research subtree + `AiResearchPanel`  
- **Works:** Auth gates on private routes; quick analyzer tab; project cards; report editor with generate/regenerate/export/version modals.  
- **Gaps:** Authenticated create/edit/delete **UNVERIFIED**; `defaultLandingPage` pref unused.  
- **Verdict:** **Partial**.

#### `/copilot`  
- **API:** Sessions, messages, documents, quarterly, public financial/news/risk/peers for context  
- **Works:** Unauthenticated fallback to `AiResearchPanel`; authenticated multi-turn with citations; document upload; quarterly button; delete session.  
- **Gaps:** `analyzeQuarterly` / bull-bear / explain backend routes not linked — **FE-INT-011**; ask form requires `activeId` (must create session first — discoverability).  
- **Verdict:** **Partial**.

#### `/valuation`  
- **API:** `phase4` valuation lifecycle  
- **Works:** Method tabs, assumption sliders, auto-recalc debounce, sensitivity/scenarios buttons, peer exclusion list when authenticated.  
- **Gaps:** Manual symbol/exchange text fields only — **FE-UX-020**; method change calls `updateValuationModel` even when `activeId` null — **FE-BUG-020**.  
- **Verdict:** **Partial**.

#### `/risk`  
- **API:** `GET /risk/company/:id`, `POST .../evaluate`  
- **Works:** Re-evaluate button, flag cards with severity.  
- **Gaps:** No instrument search; relies on query string defaulting to RELIANCE; no loading skeleton; empty flag list has no dedicated empty state — **FE-UX-021**.  
- **Verdict:** **Partial**.

---

### 4.6 Portfolio, watchlists, alerts

#### `/portfolio`, `/portfolio/[portfolioId]`  
- **API:** Core ledger + performance + allocation; `PortfolioIntelligencePanel` → phase5 analytics; per-holding `getRiskSummary`  
- **Works:** Create portfolio modal, import/export CSV preview/confirm, transaction modal, performance chart range, allocation section, intelligence tab (XIRR, TWR, tax, dividends, risk concentration).  
- **Gaps:** `createBroker`, tax lots, consolidated holdings, import reconciliation — no UI — **FE-INT-001–004**; TWR range fixed `1Y` in intelligence panel; broker count read-only.  
- **Verdict:** **Partial** (core ledger implemented in source; auth persistence unverified).

#### `/watchlists`, `/watchlists/[watchlistId]`, `/favorites`  
- **Works:** Standard auth gates, CRUD patterns, watchlist news section on detail.  
- **Gaps:** Browser persistence after refresh **UNVERIFIED** (P0).  
- **Verdict:** **Partial**.

#### `/alerts`, `/notifications`  
- **Works:** Alert create modal with live preview mutation, type tabs, manual evaluate trigger; notifications filters, mark read/delete per item, mark all read.  
- **Gaps:** `useAlertPreferences` / `updateAlertPreferences` **never imported** in any `.tsx` — preferences section in settings is static badges only — **FE-INT-005**.  
- **Verdict:** **Partial**.

---

### 4.7 News, announcements, calendar

#### `/news`, `/announcements`, `/announcements/[id]`  
- **Verdict:** **Functional (public)** per P0 audit (filters, detail, AI summarize on detail).

#### `/calendar`  
- **API:** `listCalendarEvents` only  
- **Works:** Month navigation, list vs month toggle, links to stock pages, empty state with ingest API hint.  
- **Gaps:** `listCalendarSubscriptions`, `createCalendarReminder` unused; month view is grouped list not calendar grid; signed-in copy promises settings reminders not built — **FE-INT-006–007**.  
- **Verdict:** **Partial**.

---

### 4.8 Settings

#### `/settings/profile`, `/settings/preferences`, `/settings/security`  
- **Works:** Tab navigation, profile PATCH, preferences PATCH, delete account with confirmation field.  
- **Gaps:** Theme/light/system saved but `layout.tsx` always applies dark gradient — **FE-PREF-001**; `preferredCurrency`, `defaultExchange`, `tableDensity`, `defaultLandingPage` not read app-wide — **FE-PREF-002**; alert channel toggles non-interactive.  
- **Verdict:** **Partial**.

---

### 4.9 Missing routes (requested scope)

| Requested area | Status |
|----------------|--------|
| Mutual funds & ETFs | **No route**; backend `instrument_kind` only — no NAV UI |
| Administrative dashboards | **No route**; `/admin/*` backend only |
| Dashboard | Route exists but **placeholder only** |

---

## 5. Cross-cutting findings

### 5.1 Data integration

- **Real data:** Market quotes, financials, news, announcements, screener index, compare metrics — all via `apiClient` to backend (provider-dependent).
- **Hardcoded / curated:** Featured stocks on `/stocks`; default RELIANCE on `/market` and several Phase 4 pages.
- **No mock generators** in frontend source (excluding marketing copy).

### 5.2 Security & auth

- Client gates on protected pages; unauthenticated users can still download static HTML/JS bundles.
- Login honours `redirect`; register does not.

### 5.3 Responsiveness

- Tailwind breakpoints used consistently; `SiteHeader` mobile menu (`md:hidden` hamburger).
- Wide tables use horizontal scroll (`overflow-x-auto`) on stock and portfolio tabs.
- Tablet-specific layout not re-tested this pass.

### 5.4 Accessibility

- Sparse `aria-*` usage (header menu, some modals); many icon-only buttons lack `aria-label` (e.g. favorite star on `QuoteCard` has `title` only).
- Tab strips are `<button>` rows without `role="tablist"` / keyboard roving focus.

---

## 6. Related deliverables

| Document | Purpose |
|----------|---------|
| [08-frontend-screen-inventory.md](./08-frontend-screen-inventory.md) | Route ↔ file ↔ API matrix |
| [09-ui-ux-issues.md](./09-ui-ux-issues.md) | Issue register with priorities |
| [10-frontend-integration-gaps.md](./10-frontend-integration-gaps.md) | API ↔ UI disconnects |

---

## 7. Recommended verification backlog (non-code)

1. Authenticated Playwright/Cypress suite for watchlists, portfolio CRUD, alerts, notifications.  
2. Re-run P0-style browser pass including **new** routes: `/calendar`, `/copilot`, `/risk`, `/valuation`.  
3. Signed-in portfolio FX and intelligence tab against live API.  
4. Mobile 390px pass on authenticated flows.