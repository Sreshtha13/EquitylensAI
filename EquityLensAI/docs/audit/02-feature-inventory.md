# EquityLensAI — Feature Inventory

**Audit date:** 2025-12-29  
**Status legend:** `NOT_STARTED` | `UI_ONLY` | `BACKEND_ONLY` | `PARTIAL` | `IMPLEMENTED` | `TESTED` | `PRODUCTION_VERIFIED` | `BLOCKED` | `UNVERIFIED`  
**Priority:** P0 critical · P1 important · P2 enhancement · P3 nice-to-have

No feature is marked `PRODUCTION_VERIFIED` (no deployment/runbook evidence in this audit).

---

## Foundation & platform

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| PLT-001 | 1 | API liveness | `ApiStatus`, home | `GET /health` | — | — | Returns OK | `health.test.ts` | Uses liveness not readiness on home | — | P2 |
| PLT-002 | 1 | Readiness & dependencies | — | `GET /health/ready`, `/dependencies` | — | Supabase optional | Dependency probe | `health.test.ts` | Not surfaced in UI | PLT-003 | P1 |
| PLT-003 | 1 | Prometheus-style metrics | — | `GET /metrics` | — | — | In-memory metrics | `health.test.ts` | No Grafana wiring in repo | — | P2 |
| PLT-004 | 1 | OpenAPI + Scalar docs | — | `/docs`, `/api/v1/openapi.json` | — | — | Serves spec | `docs.test.ts`, `apiContract.test.ts` | **11 Phase 5 routes undocumented**; calendar absent from OpenAPI | BRK-001 | P1 |
| PLT-005 | 13 | Rate limiting | — | middleware | — | — | IP/user limits | `rateLimit.test.ts` | UNVERIFIED under load | — | P2 |
| PLT-006 | 2 | Admin ingestion & data quality | — | `/admin/*` | ingestion tables | Providers | Job enqueue, quality stats | `financialDataJobs.test.ts` partial | **No frontend admin console** | FIN-010 | P2 |

---

## Authentication & users

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| AUTH-001 | 6 | Registration | `/register` | `POST /auth/register` | `user_profiles` | Supabase Auth | Creates user | phase6, phase18 | No `redirect` query on register | — | P1 |
| AUTH-002 | 6 | Login / refresh / logout | `/login` | `POST /auth/login`, refresh, logout | — | Supabase | JWT session | phase6, authLifecycle | Client-only route guard | — | P0 |
| AUTH-003 | 6 | Password reset | forgot/reset pages | forgot/reset | — | Supabase | Token flow | Partial | Email delivery UNVERIFIED | — | P1 |
| AUTH-004 | 6 | Profile CRUD | `/settings/profile` | `GET/PATCH /users/me` | `user_profiles` | — | Update display name | phase6 | Browser persistence not re-audited | AUTH-002 | P1 |
| AUTH-005 | 6 | Preferences | `/settings/preferences` | `GET/PATCH .../preferences` | `user_preferences` | — | Theme, market, currency | phase6 | — | AUTH-002 | P1 |
| AUTH-006 | 6 | Account deletion | `/settings/security` | `DELETE /users/me` | cascades | — | Confirmed delete | phase6 | Destructive path not browser-tested | AUTH-002 | P1 |
| AUTH-007 | 6 | Cross-user isolation | — | all private routes | RLS | — | 403/404 across tenants | `securityCrossUser.test.ts` | RLS on new phase5 tables incomplete | BRK-002 | P0 |

---

## Watchlists & favorites

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| WL-001 | 6 | Watchlist CRUD | `/watchlists` | `/watchlists` | `watchlists` | — | Full CRUD | phase6 | — | AUTH-002 | P1 |
| WL-002 | 6 | Watchlist items & reorder | `/watchlists/[id]` | items APIs | `watchlist_items` | — | Add/remove/reorder | phase6 | Quote refresh per item | MKT-001 | P1 |
| WL-003 | 6 | Favorites | `/favorites`, modals | `/favorites` | `user_favorites` | — | Star symbols | phase6 | — | AUTH-002 | P2 |
| WL-004 | 8 | Watchlist news digest | watchlist page section | `GET /users/me/watchlist-news` | news tables | Google/NSE/BSE | Deduped feed | phase8 | — | NEWS-001 | P2 |

---

## Market data & instruments

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| MKT-001 | 2 | Symbol search | search components | `GET /stocks/search` | instrument cache/DB | Angel/Yahoo | Search universe | marketRoutes, phase18 | Curated featured list on `/stocks` | — | P0 |
| MKT-002 | 2 | Live quote | stock/market pages | `GET /stocks/:symbol/quote` | cache | Angel/Yahoo | Quote + provenance | marketRoutes | “Live” label when stale | — | P1 |
| MKT-003 | 2 | Historical OHLCV | charts | `GET .../history` | `market_daily_observations` | Angel/Yahoo | Candles | stockDetail | Canonical path optional | FIN-002 | P1 |
| MKT-004 | 2 | Market overview | home, `/market` | `GET /market/overview` | — | Angel/Yahoo | Indices, leaders | marketRoutes | Breadth/leaders often unavailable | — | P1 |
| MKT-005 | 2 | Provider status | `MarketOverviewBar` | `GET /market/providers` | — | — | Lists providers | marketRoutes | — | — | P2 |
| MKT-006 | 2 | Benchmark history | stock charts | `GET /market/benchmark-history` | observations | Yahoo | Index comparison | stockDetail | — | MKT-003 | P2 |
| MKT-007 | 7 | Company profile | stock detail | `GET /stocks/:symbol/profile` | instruments | — | Sector, ISIN | stockDetail | — | — | P1 |
| MKT-008 | 7 | Performance stats | stock detail | `GET .../performance` | — | quotes/history | Returns/years | stockDetail | — | MKT-003 | P1 |
| MKT-009 | 7 | Shareholding | stock tab | `GET .../shareholding` | — | Yahoo/licensed | Holdings % | stockDetail | Often unavailable | — | P2 |
| MKT-010 | 7 | Corporate actions | stock tab | `GET .../corporate-actions` | financial-data | providers | Splits/dividends | corporateAction tests | — | PF-006 | P2 |
| MKT-011 | 2 | Canonical instrument search | hooks | `GET /instruments` | `instruments` | — | ID-based model | instrumentsRoutes | Duplicates MKT-001 UX | — | P2 |
| MKT-012 | 2 | Data freshness snapshot | stock detail | `GET /data/freshness/:id` | metadata | — | Per-field freshness | instrumentsRoutes | Not shown on all screens | — | P2 |
| MKT-013 | 2 | Stock master ingest | — | `POST /stocks/ingest`, admin jobs | instruments | Angel | Batch ingest | instrumentIngestion | Manual/ops | PLT-006 | P2 |
| MKT-014 | 2 | FX conversion for portfolios | portfolio UI badges | valuation services | — | FX provider | Converts holdings | fxCurrency.test.ts | UI “Unavailable” paths | AUTH-002 | P1 |

---

## Financial intelligence

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| FIN-001 | 2 | Financial analysis bundle | stock, compare, research | `GET /financial/:symbol/analysis` | screener metrics | Yahoo | Ratios TTM | financialRoutes | Data quality outliers | — | P0 |
| FIN-002 | 2 | Statements | stock detail | `GET .../statements` | — | Yahoo | Raw statements | financialRoutes | — | — | P1 |
| FIN-003 | 2 | Health score | stock | `GET .../health-score` | — | — | Piotroski-style | healthScore.test.ts | — | FIN-001 | P2 |
| FIN-004 | 2 | Valuation history chart | stock | `GET .../valuation-history` | — | Yahoo | PE/PB series | financialRoutes | — | — | P2 |
| FIN-005 | 2 | Segment breakdown | stock | `GET .../segments` | — | Yahoo | Revenue segments | financialRoutes | — | — | P3 |
| FIN-010 | 2 | Financial data worker | — | worker service | job tables | multiple | Scheduled sync | financialDataJobs | Off unless env enabled | PLT-006 | P1 |

---

## Screener

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| SCR-001 | 3 | Metrics catalog | `/screener` | `GET /screener/metrics` | SQL functions | — | Filter metadata | phase11 | — | — | P1 |
| SCR-002 | 3 | Run screen | `/screener` | `POST /screener/run` | `financial_screener_metrics` | — | SQL screen | phase11, screener | Requires DB for strict path | — | P0 |
| SCR-003 | 3 | Templates | UI | `GET /screener/templates` | — | — | Presets | phase11 | — | — | P2 |
| SCR-004 | 11 | Saved screens | `/screener/saved` | CRUD `/screener/saved` | `saved_screens` | — | Persist strategies | phase11 | Auth-only | AUTH-002 | P1 |
| SCR-005 | 11 | Run history | — | `GET /screener/runs` | `screener_runs` | — | Audit snapshots | phase11 | No dedicated UI page | SCR-004 | P2 |
| SCR-006 | 3 | AI natural-language interpret | screener page | `POST /ai/screener/interpret` | — | Gemini | NL → filters | aiResearch | Needs API key | AI-001 | P2 |
| SCR-007 | 3 | AI screener execute | — | `POST /ai/screener` | PostgREST metrics | Gemini | End-to-end AI screen | aiResearch | No first-class UI button | SCR-006 | P3 |

---

## Compare & peers

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| CMP-001 | 12 | Multi-company compare | `/compare` | `POST /compare` | — | FIN-001 | Side-by-side metrics | phase12 | Multiple outliers | FIN-001 | P0 |
| CMP-002 | 12 | Peer suggestions | compare, copilot | `GET /compare/peers/:symbol` | — | heuristics | Peer list | phase12 | — | — | P1 |
| CMP-003 | 12 | Benchmarks & history | compare | POST benchmarks/history | — | history | Time series compare | phase12 | — | MKT-003 | P1 |
| CMP-004 | 12 | AI comparison narrative | compare panel | `POST /ai/comparison-analysis` | — | Gemini | Text synthesis | phase12 partial | Provenance guardrails | AI-001 | P2 |
| CMP-005 | 12 | Saved comparisons | `/compare/saved` | `/compare/saved` | `saved_comparisons` | — | CRUD + duplicate | phase12 | — | AUTH-002 | P1 |
| CMP-006 | 12 | Export CSV | compare UI | client-side | — | — | Downloads CSV | — | No server export | — | P3 |

---

## News & announcements

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| NEWS-001 | 8 | Market news feed | `/news` | `GET /news` | `news_items` | Google RSS | Paginated feed | phase8 | — | — | P1 |
| NEWS-002 | 8 | Company news | stock tab | `GET /stocks/:symbol/news` | same | — | Filtered | phase8 | — | — | P1 |
| NEWS-003 | 8 | Announcements feed | `/announcements` | `GET /announcements` | `corporate_announcements` | NSE/BSE | Filings | phase8 | — | — | P1 |
| NEWS-004 | 8 | Announcement detail + AI summary | detail page | GET + summarize | — | Gemini optional | Summary | phase8 | — | AI-001 | P2 |
| NEWS-005 | 8 | News ingest job | — | `POST /news/ingest` | — | providers | On-demand ingest | phase8 | Slow (3–4s in tests) | — | P2 |
| NEWS-006 | 8 | News operational status | — | `GET /news/status` | — | — | Provider telemetry | phase8 | No UI | — | P3 |

---

## Alerts & notifications

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| ALT-001 | 9 | Alert CRUD | `/alerts` | `/alerts` | `alert_rules` | — | Rule storage | phase9 | — | AUTH-002 | P1 |
| ALT-002 | 9 | Preview & supported types | create modal | preview, supported-types | — | quotes | Dry-run evaluate | phase9 | — | MKT-002 | P1 |
| ALT-003 | 9 | Scheduler evaluation | — | in-process 60s timer | `alert_events` | quotes | Fires rules | phase9 | **Env toggle not wired** | — | P1 |
| ALT-004 | 9 | Notifications inbox | `/notifications` | `/notifications` | `notifications` | — | In-app feed | phase9 | No email/push send | — | P1 |
| ALT-005 | 9 | Notification preferences | UI | `/notifications/preferences` | `user_alert_preferences` | — | Channel prefs | phase9 | Push not delivered | — | P2 |
| ALT-006 | 5 | Extended alert types (corporate/watchlist metric) | — | migration only | `alert_rules` | — | **NOT evaluated** | — | Evaluator not extended | ALT-003 | P2 |
| ALT-007 | 9 | Volume alert formatting | — | evaluator | — | — | Triggers | **failing test** locale | BRK-003 | P2 |

---

## Portfolio (core)

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| PF-101 | 10 | Portfolio CRUD | `/portfolio` | `/portfolios` | `portfolios` | — | Multiple portfolios | phase10 | — | AUTH-002 | P0 |
| PF-102 | 10 | Transaction ledger | detail page | transactions API | `portfolio_transactions` | — | BUY/SELL FIFO | phase10 | — | PF-101 | P0 |
| PF-103 | 10 | Holdings & summary | detail | holdings, summary | snapshots | quotes | Market value | phase10 | FX edge cases | MKT-014 | P0 |
| PF-104 | 10 | Allocation & performance | detail | allocation, performance | — | history | Charts | phase10 | — | MKT-003 | P1 |
| PF-105 | 10 | CSV import/export | modal | import preview/confirm, export | — | — | Bulk trades | phase10 | Broker parsers missing | — | P1 |
| PF-106 | 10 | Portfolio risk (legacy) | — | `GET .../risk` (phase10 path) | — | history | Basic metrics | phase10 | Overlaps PF-201 | — | P2 |

---

## Portfolio intelligence (Phase 5)

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| PF-201 | 5 | XIRR | Intelligence panel | `GET .../performance/xirr` | transactions | — | IRR solver | phase5 unit | No API integration test | PF-102 | P1 |
| PF-202 | 5 | TWR | panel | `GET .../performance/twr` | — | — | Linked returns | phase5 unit | — | PF-102 | P1 |
| PF-203 | 5 | Portfolio risk analytics | panel | `GET .../risk` | — | history | Concentration/vol | partial | Beta blocked | MKT-003 | P2 |
| PF-204 | 5 | Indian capital gains FIFO | panel | `GET .../tax/capital-gains` | `tax_lots` | — | STCG/LTCG est. | phase5 unit | **Estimates only**; memory tax rules | migration | P1 |
| PF-205 | 5 | Tax lots API | — | `GET .../tax/lots` | `tax_lots` | — | Lot detail | — | No UI | PF-204 | P3 |
| PF-206 | 5 | Dividend income | panel | `GET .../dividends` | dividend_* | corporate actions | Summary | — | Sync partial | MKT-010 | P2 |
| PF-207 | 5 | Broker accounts | panel | brokers CRUD | `broker_accounts` | — | Labels | — | Memory fallback | migration | P2 |
| PF-208 | 5 | Consolidated holdings | — | `GET .../holdings/consolidated` | brokers | — | Merge by symbol | — | No dedicated UI | PF-207 | P2 |
| PF-209 | 5 | Import reconciliation | — | `GET .../import/reconciliation` | `portfolio_import_batches` | — | Batch status | — | No UI | PF-105 | P2 |
| PF-210 | 5 | Mutual fund / ETF buckets | allocation UI | `instrument_kind` column | migration | NAV provider | Classification only | — | **No NAV feed** | — | P2 |

---

## Calendar & market intelligence (Phase 5)

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| CAL-001 | 5 | Investment calendar list | `/calendar` | `GET /calendar/events` | `investment_events` | news/corp actions | Lists events | — | **Public endpoint** | migration | P1 |
| CAL-002 | 5 | Event ingest per symbol | — | `GET /calendar/events/ingest/:symbol` | — | — | Populates events | — | No UI button | — | P2 |
| CAL-003 | 5 | Subscriptions | — | `/calendar/subscriptions` | `event_subscriptions` | — | Backend only | — | **No frontend** | AUTH-002 | P2 |
| CAL-004 | 5 | Reminders | — | `/calendar/reminders` | `event_reminders` | — | Backend only | — | Settings link not built | CAL-003 | P2 |
| MKT-020 | 5 | Enriched market overview | `MarketOverviewBar` | overview payload | — | — | Honest unavailable fields | — | FII/DII blocked | licensed feed | P3 |

---

## AI — research & copilot (Phase 4)

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| AI-001 | 4 | Gemini client & guardrails | — | `ai/*` | — | Gemini | Rate limits, errors | geminiClient | Key required | — | P0 |
| AI-002 | 13 | One-shot AI research | research panel | `POST /ai/research` | — | Gemini | Structured answer | aiResearch, phase18 | — | FIN-001 | P1 |
| CP-001 | 4 | Copilot sessions | `/copilot` | `/copilot/sessions` | `research_sessions` | Gemini | Chat threads | phase4Risk | Memory/DB hybrid | AI-001 | P1 |
| CP-002 | 4 | Copilot messages & evidence | copilot | POST messages | messages/evidence | Gemini | Citations enforced | phase4Risk | — | CP-001 | P1 |
| CP-003 | 4 | PDF document upload | copilot | `/copilot/documents` | `document_uploads` | storage path | Upload/validate | phase4Risk | Storage UNVERIFIED | Supabase storage | P1 |
| CP-004 | 4 | Quarterly analysis | copilot | `POST .../analysis/quarterly` | — | Gemini + fixtures | QoQ/YoY labels | phase4Risk | — | FIN-002 | P2 |
| CP-005 | 4 | Extra copilot analysis routes | — | bull-bear, peers, risk, news, explain | — | Gemini | **BACKEND_ONLY** | — | No UI entry points | CP-001 | P3 |

---

## Risk & valuation (Phase 4)

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| RSK-001 | 4 | Red-flag rule engine | `/risk`, stock section | `POST /risk/.../evaluate` | flags tables | — | Deterministic rules | phase4Risk | Public page (no auth) | — | P1 |
| RSK-002 | 4 | Risk summary & history | risk UI | GET summary/history | — | — | Aggregates | phase4Risk | companyId `EXCH:SYM` | — | P1 |
| VAL-001 | 4 | Financial inputs for models | `/valuation` | `GET .../financial-inputs` | snapshots | FIN-001 | Pulls inputs | phase4Valuation | Manual symbol entry | — | P1 |
| VAL-002 | 4 | Valuation model CRUD | valuation page | `/valuation/models` | valuation_* tables | — | DCF, multiples | phase4Valuation | — | AUTH-002 | P1 |
| VAL-003 | 4 | Calculate / reproduce | valuation | POST calculate/reproduce | — | — | Deterministic engines | phase4Valuation | — | VAL-002 | P1 |
| VAL-004 | 4 | Scenarios & sensitivity | valuation | POST scenarios/sensitivity | — | — | What-if | phase4Valuation | **Undocumented in index.json** | VAL-002 | P2 |
| VAL-005 | 4 | Valuation peers helper | valuation | `GET .../peers` | — | CMP-002 | Peer multiples | — | — | CMP-002 | P3 |

---

## Research workbench (Phase 13)

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| RES-001 | 13 | Projects CRUD | `/research` | `/research/projects` | `research_projects` | — | Workspaces | phase13 | — | AUTH-002 | P1 |
| RES-002 | 13 | Reports & sections | report editor | reports API | `research_reports` | — | Structured reports | phase13 | — | RES-001 | P1 |
| RES-003 | 13 | Evidence register | UI table | assembly services | versions | FIN-001 | Provenance | phase13 | — | FIN-001 | P1 |
| RES-004 | 13 | Notes | notes panel | notes API | `research_notes` | — | Analyst notes | phase13 | — | RES-001 | P2 |
| RES-005 | 13 | PDF/CSV export | download buttons | export routes | — | — | Binary exports | phase13 | — | RES-002 | P2 |
| RES-006 | 13 | Templates gallery | `/research/templates` | `GET /research/templates` | — | — | Starters | phase13 | Auth gate | AUTH-002 | P2 |

---

## UI shells & missing product

| ID | Phase | Feature | Frontend | Backend API | Database | External deps | Actual functionality | Tests | Gaps | Deps | P |
|----|-------|---------|----------|-------------|----------|---------------|----------------------|-------|------|------|---|
| UI-001 | — | Dashboard | `/dashboard` | — | — | — | Placeholder text | — | **NOT_STARTED** | — | P2 |
| UI-002 | — | Next.js auth middleware | — | — | — | — | — | — | **Missing** | AUTH-002 | P1 |
| UI-003 | 5 | Shareholding change alerts | — | — | — | licensed | — | — | **BLOCKED** | — | P3 |
| DEL-001 | 9 | Email notification delivery | — | — | `notification_deliveries` | Resend | Schema only | — | **NOT_STARTED** | — | P2 |

---

## Test coverage summary

| Layer | Files | Approx. tests | Notes |
|-------|-------|-------------|-------|
| Backend | 45 `*.test.ts` | 367 | 364 pass; 3 fail (2025-12-29) |
| Frontend | 0 | 0 | No `test` script |
| E2E / UAT | `phase18UatJourneys.test.ts` | 5 journeys | In-memory/test DB paths |

**Features without meaningful automated tests (selection):** CAL-001–004, PF-205–209, CP-005, MKT-020, PLT-006 UI, all frontend-only flows (34 routes), email delivery, production RLS live tests (`liveRlsIsolation.test.ts` exists but requires live Supabase).