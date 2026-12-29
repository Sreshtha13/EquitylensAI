# EquityLensAI — Frontend Functionality Audit

**Date:** 2026-12-29  
**Scope:** Audit-only review of every App Router screen, interaction, data path, and UI state. No application source was modified.  
**Starting point:** [01-complete-repository-audit.md](./01-complete-repository-audit.md) and companion Prompt 01 documents.  
**Companion documents:**

- [08-frontend-screen-inventory.md](./08-frontend-screen-inventory.md)
- [09-ui-ux-issues.md](./09-ui-ux-issues.md)
- [10-frontend-integration-gaps.md](./10-frontend-integration-gaps.md)

---

## 0. Method and verification limits

| Check | Result |
|---|---|
| Source inspection | All 34 `frontend/app/**/page.tsx` routes, 67 components, API clients, hooks, header/footer |
| Live browser | `http://localhost:3000` with backend on `:4000`, 2026-12-29 evening IST |
| Public screens exercised | Home, dashboard, market, stocks, RELIANCE detail (overview + financials), calendar, news, announcements + detail, screener (run + Next), compare TCS/INFY, research, copilot, risk, valuation, login invalid credentials, register, forgot/reset password |
| Authenticated CRUD | **Not exercised.** No login session was created. Protected routes were verified only as unauthenticated gates. |
| Mobile 390px | Market page: no overflow; hamburger opened full nav |
| Tablet 768px | Home page: `scrollWidth` 1122 vs `innerWidth` 768 — header overflow |
| Desktop ~1036px | Header overflow previously measured (`scrollWidth` 1075–1122) |
| Frontend automated tests | **None** (`frontend/package.json` has no test script) |

A screen is **complete** only when expected interactions, data integration, validation, loading, error, and empty states work. Rendering successfully is not sufficient.

Statuses used in this audit:

| Status | Meaning |
|---|---|
| `COMPLETE` | Interactions, data, validation, loading, error, and empty states work for the intended public/auth path |
| `USABLE_WITH_GAPS` | Primary path works with real data, but material interaction, formatting, freshness, or state gaps remain |
| `PARTIAL` | Some intended behavior is missing, broken, or only source-verified |
| `GATE_ONLY` | Unauthenticated gate works; signed-in CRUD was not browser-verified |
| `PLACEHOLDER` | Route exists; product function does not |
| `MISSING` | Requested product surface has no route |

**No screen is `COMPLETE`.**

---

## 1. Executive summary

EquityLensAI’s frontend is a Next.js 15 App Router client over Express `/api/v1`. Public market, stock, news, announcements, screener, and compare screens load **real API data**. Honest unavailability is used for breadth, FII/DII, shareholding, segments, and consensus EPS.

The product is not functionally complete:

- Screener **Next** re-runs page 1 because `runScreener` never sends `offset`/`limit`.
- `/risk` failed live with `PERSISTENCE_FAILED`.
- News and announcements are ~5 days old while labeled live/verified; backend hardcodes `isStale: false`.
- Angel quotes and NSE indices are labeled **Live** at 20:31 IST, after the cash session.
- Calendar is empty and tells users to call an ingest API.
- Dashboard is a placeholder. There is no admin UI, no mutual-fund/ETF product screen, and no Next.js `middleware.ts`.
- Authenticated portfolio, watchlist, alert, research, and settings flows remain **GATE_ONLY**.

| Verdict | Count |
|---|---:|
| Routes inventoried | 34 pages + layout shell |
| `COMPLETE` | 0 |
| `USABLE_WITH_GAPS` | 12 |
| `PARTIAL` | 6 |
| `GATE_ONLY` | 14 |
| `PLACEHOLDER` | 1 |
| `MISSING` (requested, no route) | 3 surfaces |

---

## 2. Cross-cutting findings

### 2.1 Data honesty vs freshness labeling

Public quotes for RELIANCE rendered ₹1,221.00 from Angel One. Market overview rendered NIFTY 50 / NIFTY BANK from Angel. Breadth and FII/DII copy is honest.

Freshness labeling is not honest after hours: Angel normalizer always sets `freshness: 'live'` and `isStale: false`. News/announcement services also hardcode `isStale: false` while `lastRetrievedAt` was 2026-12-24.

### 2.2 Auth model

Sessions live in `localStorage`. There is no `frontend/middleware.ts`. Protected pages render a client gate or redirect. APIs still enforce `requireAuth`. Several sign-in CTAs omit `?redirect=`.

### 2.3 Controls that look functional but fail

| Control | Screen | Failure |
|---|---|---|
| Screener Next / Previous | `/screener` | Offset is computed in UI, never sent |
| Use Template | `/research/templates` | Opens create modal with default `comprehensive_research` |
| Favorites “View Chart →” | `/favorites` | Always `/market` |
| Valuation Sensitivity / Scenarios | `/valuation` | Clickable with no saved model; no-op |
| Settings theme / density / landing | `/settings/preferences` | Saved, never applied |
| Calendar subscriptions copy | `/calendar` | Points to Settings; Settings has no such UI |
| Compare Save Set / Screener Save Strategy | `/compare`, `/screener` | Modal opens signed out; API then fails |

### 2.4 Number and date formatting

Statements and compare tables format INR as ₹ Cr and USD as $B/$M. Quarterly analysis, valuation inputs, and copilot ratios print raw numbers (`3306010000000`, `10572190000000`, `11.480781181571652`). Dates use `toLocaleString()` without a fixed locale, which also matches the live `SiteHeader` hydration overlay (`SiteHeader.tsx` 77:17).

### 2.5 Accessibility and responsiveness

Existing dark visual system is consistent. Gaps: no skip link; password visibility buttons have no accessible name; chart SVGs lack text alternatives; header overflows at tablet and mid-desktop widths; mobile hamburger works at 390px.

---

## 3. Screen-by-screen assessment

### 3.1 `/` Home — `USABLE_WITH_GAPS`

| Item | Finding |
|---|---|
| APIs | `GET /health`, `GET /market/overview`, `GET /market/providers` |
| Live | Overview loaded NIFTY 50 25,274.85 and NIFTY BANK; API reachable |
| Interactions | Open Market Terminal, NSE/US switcher |
| States | Health pending/error/success present |
| Gaps | Hero copy is Phase 2-centric. Health uses liveness, not readiness. Indices labeled Live at 20:31 IST. |

### 3.2 `/dashboard` — `PLACEHOLDER`

Live page: “Coming in the next phase.” / “Dashboard infrastructure ready.” No APIs, no widgets, not linked in `SiteHeader`.

### 3.3 `/login` — `USABLE_WITH_GAPS`

Required email/password, submitting state, invalid credentials message (“Invalid login credentials”) verified live. Safe `?redirect=` with relative-path check. Password toggle has no accessible name.

### 3.4 `/register` — `PARTIAL`

Form renders with required email/password. Source: success always `router.push('/watchlists')`; `?redirect=` ignored. Live signup and email confirmation were not exercised.

### 3.5 `/forgot-password` — `USABLE_WITH_GAPS`

Form, required email, submitting/error paths exist. Live email delivery was not exercised.

### 3.6 `/reset-password` — `USABLE_WITH_GAPS`

Missing-token warning verified live; Update password disabled without token. Password rules exist. Live recovery-token completion was not exercised.

### 3.7 `/market` — `USABLE_WITH_GAPS`

Live NSE overview, RELIANCE quote ₹1,221.00, history table, NSE/US switcher, search. Breadth and FII/DII honest. Mobile 390px usable. Gaps: Live label after hours; `MarketIntelligenceExtras` always queries NSE even if overview switches to US; search filters are All / NSE / US with no BSE.

### 3.8 `/stocks` — `USABLE_WITH_GAPS`

Search + featured bluechip links render. Uses legacy `/stocks/search`, not canonical `/instruments`. Featured list is curated navigation, not the full universe.

### 3.9 `/stocks/[exchange]/[symbol]` — `USABLE_WITH_GAPS`

RELIANCE resolved. Quote, freshness banner, chart ranges, tabs, annual statements in ₹ Cr, financials loading/error/retry. Segments unavailable honestly.

Gaps:

- Quote labeled Live at 20:28 IST; observed earlier.
- Chart subtitle “Adjusted close series” while series plots `c.close`.
- Quarterly table shows `3306010000000` while statements show ₹ Cr.
- Favorite sends signed-out users to `/login` without redirect; watchlist modal login link also omits redirect.
- Search select uses `window.location.href`.
- Shareholding / corporate actions / AI tabs exist; signed-in actions not exercised.
- Dual quote path (canonical vs legacy).

### 3.10 Financial statements and ratios (stock tabs) — `USABLE_WITH_GAPS`

Annual income statement for RELIANCE rendered formatted ₹ Cr. Period toggles annual/quarterly/TTM and statement-type tabs exist. Ratio grids format percents. Quarterly QoQ/YoY block does not. Scope unverified warning is shown.

### 3.11 `/calendar` — `PARTIAL`

List/Month and Previous/Next work. Live November and December 2026 returned no events. Empty copy cites `GET /api/v1/calendar/events/ingest/:symbol`. Unauthenticated copy says subscriptions/reminders are managed from Settings; Settings has no such UI. Client helpers for subscriptions/reminders are unused.

### 3.12 `/news` — `USABLE_WITH_GAPS`

Feed loaded 20 items, Load More present, category filter works. Earnings filter returned empty because stored items are categorized `Market News`. Label “Live Verified Feed” with items “5d ago”. Some excerpts still contain truncated HTML (`Details</`, `Early Trading<`). Freshness chip shows provider, not last-retrieved age.

### 3.13 `/announcements` and `/announcements/[id]` — `USABLE_WITH_GAPS`

Feed loaded NSE filings (NTPCGREEN, MOTHERSON, …). Exchange and category filters present. Detail page for `ann_1c2e1e748c28e3db` showed filing download, AI summary, disclaimer. Feed `lastRetrievedAt` 2026-12-24 while labeled official/live. Signed-in summarize regenerate not fully retested this pass.

### 3.14 `/screener` — `PARTIAL`

Run Screen previously returned 143 matches, first symbols ZENSARTECH / YOGI / WELCORP, “Showing 1–25 of 143”. After Next, still page 1 (`Showing 1–25 of 143`, ZENSARTECH). Source: `executeCurrentScreen` accepts `offset` but `runScreener` posts only `rootGroup/period/exchange/sort/query`. CSV export exports the current page only. Save Strategy opens without login gate. Sector/industry query params **are** consumed.

### 3.15 `/screener/saved` — `GATE_ONLY`

Unauthenticated gate verified live. CRUD/run not browser-verified.

### 3.16 `/compare` — `USABLE_WITH_GAPS`

TCS/INFY table rendered live. TCS revenue ₹267,021.00 Cr vs INFY $20.16B with mixed-currency warnings. INFY valuation multiples showed `—` (null), not the extreme P/B previously reported. Period/scope/interval/export/AI controls exist. Gaps: Save Set has no login gate; benchmark/history failures become `null` with empty chart copy rather than an error; Saved Sets not in main nav.

### 3.17 `/compare/saved` — `GATE_ONLY`

Gate verified live. Source: Open navigates with symbols only and drops stored `period` and `scope`.

### 3.18 `/research` — `PARTIAL`

Unauthenticated workbench empty state asks to sign in. New Research Project redirects to login. Quick Fundamental Analyzer is public. Project list query has loading and empty, but **no error branch** — a failed list looks empty. Quick lookup defaults RELIANCE / “Reliance Industries Limited”.

### 3.19 `/research/templates` — `GATE_ONLY` / `PARTIAL`

Unauth gate verified. Source: Use Template ignores `tpl.id`; `CreateProjectModal` defaults to `comprehensive_research`.

### 3.20 `/research/[researchId]` — `GATE_ONLY`

Unauth gate asks for sign-in with redirect. `WorkspaceTab` includes `peers` and `news` with no tab buttons or panels. Quote fallback text is `'Live'` when price is missing. Notes/errors often `console.error` only.

### 3.21 `/research/[researchId]/reports/[reportId]` — `GATE_ONLY`

Unauth gate present. `ResearchNotesPanel` receives `reportId` and writes it on create, but `filteredNotes` does not filter by `reportId`, so project notes leak into the report view.

### 3.22 `/copilot` — `PARTIAL`

Logged-out one-shot `AiResearchPanel` renders. New session disabled when signed out. Live RELIANCE snapshot loaded; ratios printed as raw numbers; risk summary unavailable because `/risk` persistence failed; peers unavailable. Quarterly analysis disabled when signed out. Delete session control is not auth-disabled (sessions list is empty when signed out).

### 3.23 `/risk` — `PARTIAL`

Live `/risk` showed “The database rejected the persistence operation”. API `GET /risk/company/NSE:RELIANCE/summary` returned `PERSISTENCE_FAILED`. Page has **no loading indicator** after Suspense. Re-evaluate has no local error handling. Shareholding/pledge unavailability copy is present.

### 3.24 `/valuation` — `PARTIAL`

Inputs eventually loaded from API, but UI prints raw values (`Revenue: 10572190000000`). Create model disabled when signed out. Sensitivity/Scenarios remain clickable and no-op without `activeId`. No loading flag. Consensus EPS honestly unavailable. Signed-in model CRUD not exercised.

### 3.25 `/portfolio` and `/portfolio/[portfolioId]` — `GATE_ONLY`

Overview gate verified live. Detail redirects to login with return path. Source: holdings, ledger, allocation, performance, CSV import/export, Phase 5 intelligence panel. Intelligence TWR range is fixed at `1Y`; missing query data shows `—` / `…` rather than error. Mutual funds have no NAV UI; ETFs appear only as holding labels.

### 3.26 `/watchlists` and `/watchlists/[watchlistId]` — `GATE_ONLY`

List gate verified live. Detail gate exists in source with redirect. Signed-in CRUD, quotes, and news not exercised. List sign-in link omits `?redirect=`.

### 3.27 `/favorites` — `GATE_ONLY`

Gate verified live. Sign-in omits redirect. Source: “View Chart →” links to `/market` instead of the instrument page.

### 3.28 `/alerts` — `GATE_ONLY`

Gate verified live. Source: create types are price, %, volume, financial, announcement, news. Phase 5 `corporate_event` and `watchlist_metric` have no create UI. “Run Evaluation” triggers global `POST /alerts/evaluate`.

### 3.29 `/notifications` — `GATE_ONLY`

Gate verified live. Filters omit `volume_alert`, `news_alert`, `corporate_event_alert`, `watchlist_alert`. No pagination controls despite client `limit`/`offset` support.

### 3.30 `/settings/profile` — `GATE_ONLY`

Gate present. Sign-in omits redirect. Signed-in save not exercised.

### 3.31 `/settings/preferences` — `GATE_ONLY` / `PARTIAL`

Gate present; sign-in omits redirect. Save uses `try/finally` with no `catch` or error UI. Theme, density, landing, currency, exchange, and period are persisted and unused by the shell. Alert Delivery section is static badges and does not call `/notifications/preferences`.

### 3.32 `/settings/security` — `GATE_ONLY`

Delete requires typing `DELETE_ACCOUNT`. Password change is a forgot-password link only. Destructive delete not exercised.

### 3.33 Administrative dashboards — `MISSING`

No `/admin` route. Admin APIs exist without UI.

### 3.34 Mutual funds and ETFs — `MISSING` as product screens

No dedicated routes. Portfolio allocation copy mentions ETFs; mutual-fund NAV is blocked on provider.

### 3.35 Layout shell — `PARTIAL`

Header, footer, auth-aware links, mobile menu. Hydration error overlay live. Header overflow at 768px and ~1036px. No skip link. `/dashboard` unlinked.

---

## 4. Completeness rule applied

| Screen group | Why not complete |
|---|---|
| Public market/stock/news/compare | Real data renders, but freshness, formatting, pagination, or error handling fail |
| Screener | Pagination broken live |
| Risk | Live API persistence failure + no loading state |
| Valuation / copilot | Public inputs load; formatting, auth-gated actions, and dependent risk data fail |
| Calendar | Empty live; ingest/subscription UX incomplete |
| Auth | Login error path works; register redirect and recovery email unverified |
| Authenticated product | Gates work; CRUD, persistence, and signed-in empty/error states unverified |
| Dashboard / admin / MF-ETF | Missing product function |

---

## 5. Recommended fix order

1. **P0:** Screener pagination payload; risk persistence; stop labeling stale quotes/news as live; header overflow + hydration; calendar empty/ops copy.
2. **P1:** Formatting on quarterly/valuation/copilot; template id; saved compare period/scope; save/login gates; preferences application and error UI; research error/notes filtering; valuation loading and disabled Sensitivity.
3. **P2:** BSE search filter; favorites chart link; notification category filters; accessibility names; dashboard/admin/MF surfaces.
4. Browser-verify every `GATE_ONLY` screen with a real session before calling those flows complete.
