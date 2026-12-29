# EquityLensAI — Frontend Screen Inventory

**Audit date:** 2025-12-29  
**Stack:** Next.js 15 App Router, React Query, client-side Supabase session via `AuthProvider`  
**Total routes:** 34 `page.tsx` files

**Legend — completion status**

| Status | Meaning |
|--------|---------|
| **COMPLETE** | Interactions + data + states verified (none at full bar in this audit) |
| **FUNCTIONAL_PUBLIC** | Public paths wired and previously browser-verified or strongly evidenced in code |
| **PARTIAL** | Renders and mostly wired; gaps in auth verification, prefs, or missing controls |
| **UI_ONLY** | No backend integration |
| **MISSING** | No frontend route for product area |

---

## Master route table

| # | Route | Page file | Auth | Primary API modules | Key child components | Mock / hardcoded | Completion status |
|---|-------|-----------|------|---------------------|----------------------|------------------|-------------------|
| 1 | `/` | `app/page.tsx` | Public | `health`, `market` | `MarketOverviewBar`, `ApiStatus` | Hero “live” copy | **PARTIAL** |
| 2 | `/dashboard` | `app/dashboard/page.tsx` | Public | — | `PageShell` | Placeholder text | **UI_ONLY** |
| 3 | `/login` | `app/login/page.tsx` | Public | `auth` | — | — | **PARTIAL** |
| 4 | `/register` | `app/register/page.tsx` | Public | `auth` | — | — | **PARTIAL** |
| 5 | `/forgot-password` | `app/forgot-password/page.tsx` | Public | `auth` | — | — | **PARTIAL** |
| 6 | `/reset-password` | `app/reset-password/page.tsx` | Public | `auth` | — | — | **PARTIAL** |
| 7 | `/market` | `app/market/page.tsx` | Public | `market`, `stocks` | `InstrumentSearch`, `QuoteCard`, `HistoricalCandles`, `MarketOverviewBar` | Default RELIANCE | **FUNCTIONAL_PUBLIC** |
| 8 | `/stocks` | `app/stocks/page.tsx` | Public | `market` (search) | `InstrumentSearch` | Featured stocks array | **PARTIAL** |
| 9 | `/stocks/[exchange]/[symbol]` | `app/stocks/[exchange]/[symbol]/page.tsx` | Public | `market`, `stocks`, `financial`, `instruments`, `news`, `phase4` | `StockHeader`, `StockChart`, financial/stock sections, `AiResearchPanel` | — | **FUNCTIONAL_PUBLIC** |
| 10 | `/news` | `app/news/page.tsx` | Public | `news` | `NewsCard` | — | **FUNCTIONAL_PUBLIC** |
| 11 | `/announcements` | `app/announcements/page.tsx` | Public | `news` | `AnnouncementCard` | — | **FUNCTIONAL_PUBLIC** |
| 12 | `/announcements/[id]` | `app/announcements/[id]/page.tsx` | Public | `news` | — | — | **FUNCTIONAL_PUBLIC** |
| 13 | `/screener` | `app/screener/page.tsx` | Mixed | `screener`, `favorites` | `FilterGroupBuilder`, `ScreenerResultsTable`, modals | NL examples | **FUNCTIONAL_PUBLIC** |
| 14 | `/screener/saved` | `app/screener/saved/page.tsx` | Auth | `screener` | — | — | **PARTIAL** |
| 15 | `/compare` | `app/compare/page.tsx` | Mixed | `compare`, `market` | `CompanySelector`, `ComparisonTable`, `AiComparisonPanel`, `HistoricalCompareChart` | — | **FUNCTIONAL_PUBLIC** |
| 16 | `/compare/saved` | `app/compare/saved/page.tsx` | Auth | `compare` | — | — | **PARTIAL** |
| 17 | `/research` | `app/research/page.tsx` | Mixed | `research`, `financial` | `AiResearchPanel`, `CreateProjectModal` | — | **PARTIAL** |
| 18 | `/research/templates` | `app/research/templates/page.tsx` | Auth | `research` | — | — | **PARTIAL** |
| 19 | `/research/[researchId]` | `app/research/[researchId]/page.tsx` | Auth | `research`, `market` | Notes, evidence, report modals | — | **PARTIAL** |
| 20 | `/research/.../reports/[reportId]` | `app/research/[researchId]/reports/[reportId]/page.tsx` | Auth | `research` | `VersionHistoryModal`, `RefreshDiffModal` | — | **PARTIAL** |
| 21 | `/copilot` | `app/copilot/page.tsx` | Mixed | `phase4`, `financial`, `news`, `compare` | `InstrumentSearch`, `AiResearchPanel` | Default RELIANCE | **PARTIAL** |
| 22 | `/risk` | `app/risk/page.tsx` | Public | `phase4` | — | Default RELIANCE | **PARTIAL** |
| 23 | `/valuation` | `app/valuation/page.tsx` | Mixed | `phase4` | — | Default RELIANCE | **PARTIAL** |
| 24 | `/calendar` | `app/calendar/page.tsx` | Public* | `phase5` (events only) | Inline month grid | Ingest hint only | **PARTIAL** |
| 25 | `/portfolio` | `app/portfolio/page.tsx` | Auth | `portfolio` | `CreatePortfolioModal`, `ImportExportModal` | — | **PARTIAL** |
| 26 | `/portfolio/[portfolioId]` | `app/portfolio/[portfolioId]/page.tsx` | Auth | `portfolio`, `phase4`, `phase5` | Holdings, transactions, charts, `PortfolioIntelligencePanel` | — | **PARTIAL** |
| 27 | `/watchlists` | `app/watchlists/page.tsx` | Auth | `watchlists` | — | — | **PARTIAL** |
| 28 | `/watchlists/[watchlistId]` | `app/watchlists/[watchlistId]/page.tsx` | Auth | `watchlists`, `market`, `favorites` | `WatchlistNewsSection`, modals | — | **PARTIAL** |
| 29 | `/favorites` | `app/favorites/page.tsx` | Auth | `favorites`, `market` | — | — | **PARTIAL** |
| 30 | `/alerts` | `app/alerts/page.tsx` | Auth | `alerts` | `CreateAlertModal`, `AlertRuleCard`, `AlertEventsModal` | — | **PARTIAL** |
| 31 | `/notifications` | `app/notifications/page.tsx` | Auth | `notifications` | `NotificationItem` | — | **PARTIAL** |
| 32 | `/settings/profile` | `app/settings/profile/page.tsx` | Auth | `auth` | — | — | **PARTIAL** |
| 33 | `/settings/preferences` | `app/settings/preferences/page.tsx` | Auth | `auth` | — | Static notification badges | **PARTIAL** |
| 34 | `/settings/security` | `app/settings/security/page.tsx` | Auth | `auth` | — | — | **PARTIAL** |

\*Calendar events list API is public on backend; page shows optional sign-in copy only.

---

## Routes not in App Router (product scope)

| Product area | Expected capability | Frontend | Backend |
|--------------|---------------------|----------|---------|
| Admin / ingestion console | Job triggers, data quality | **MISSING** | `/admin/*` |
| Mutual funds & ETFs | NAV, holdings, comparison | **MISSING** | `instrument_kind` in DB only |
| Personalized dashboard | Aggregated user home | **UI_ONLY** at `/dashboard` | N/A |
| Screener run history | Past executions browser | **MISSING** | `GET /screener/runs` |
| Email/push notification settings | Channel toggles | **PARTIAL** (static in settings) | `updateAlertPreferences` |

---

## Layout & global shell

| File | Role |
|------|------|
| `app/layout.tsx` | `QueryProvider`, `AuthProvider`, `SiteHeader`, `SiteFooter`, global dark gradient |
| `components/layout/SiteHeader.tsx` | Primary nav (17 links when authenticated), mobile menu, user dropdown |
| `components/layout/SiteFooter.tsx` | Footer links |
| `app/globals.css` | Design tokens / Tailwind base |

**Nav vs routes:** `SiteHeader` does not link `/dashboard`. Settings sub-routes reachable via user dropdown only.

---

## API client modules (18)

| Module | Used by screens (summary) |
|--------|---------------------------|
| `client.ts` | All |
| `auth.ts` | Auth, settings |
| `health.ts` | Home |
| `market.ts` | Market, stocks, watchlists, headers |
| `stocks.ts` | Stock detail sections |
| `instruments.ts` | `useCanonicalInstrument`, freshness |
| `financial.ts` | Stock, research, copilot, compare context |
| `news.ts` | News, announcements, stock tabs |
| `watchlists.ts` | Watchlists, screener modals |
| `favorites.ts` | Favorites, screener, quote card |
| `portfolio.ts` | Portfolio pages, stock header |
| `phase5.ts` | Calendar events, portfolio intelligence (**subscriptions/reminders unused**) |
| `phase4.ts` | Copilot, risk, valuation, stock risk |
| `screener.ts` | Screener pages |
| `compare.ts` | Compare pages, copilot peers |
| `research.ts` | Research workspace |
| `alerts.ts` | Alerts page |
| `notifications.ts` | Notifications (**preferences hooks unused in TSX**) |

---

## Screen composition depth

### Stock detail tabs → components

| Tab | Component(s) | API |
|-----|--------------|-----|
| Overview | `StockChart`, `CompanyOverviewSection`, `HealthScoreCard`, `ValuationSection`, `SegmentSection`, `PerformanceSection` | Mixed |
| Financials | `QuarterlyAnalysisSection`, `FinancialStatementsTable`, `FinancialTrendChart` | `/financial` |
| Fundamentals | `FinancialMetricsGrid`, `FinancialTrendChart`, `HealthScoreCard` | `/financial` |
| Valuation | `ValuationSection`, `ValuationHistoryChart` | `/financial`, link to studio |
| Shareholding | `ShareholdingSection` | `/stocks` |
| Performance | `PerformanceSection` | `/stocks` |
| Corporate Actions | `CorporateActionsTimeline` | `/stocks` |
| News & Events | `StockNewsSection`, `StockAnnouncementsSection` | `/news`, `/announcements` |
| Risk | `CompanyRiskSection` | `/risk` |
| AI Research | `AiResearchPanel`, `CopilotSessionLink` | `/ai/research`, copilot link |

### Portfolio detail tabs → components

| Tab | Component(s) | API |
|-----|--------------|-----|
| Holdings | `HoldingsTable` | `/portfolios/.../holdings` |
| Ledger | `TransactionHistoryTable` | `/portfolios/.../transactions` |
| Performance | `PortfolioPerformanceChart` | performance endpoint |
| Allocation | `PortfolioAllocationSection` | allocation endpoint |
| Intelligence | `PortfolioIntelligencePanel` | phase5 XIRR/TWR/tax/dividends/risk/brokers |

---

## Automated test coverage

| Layer | Count |
|-------|------:|
| Frontend unit / integration / E2E | 0 |
| Backend route tests (proxy for API contracts) | 367 (364 pass per 01-audit) |

---

## Build / route generation

Next.js typed routes (from build artifacts) match the 34 paths listed above. No `middleware.ts` present.