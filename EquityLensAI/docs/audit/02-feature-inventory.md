# EquityLensAI — Feature Inventory

**Date:** 2026-12-29  
**Rule:** Status is based on source inspection and the 2026-12-29 backend Vitest run. Nothing is `PRODUCTION_VERIFIED`.  
**Legend — tests:** `BE` = backend Vitest coverage; `FE` = frontend tests (none exist); `none` = no dedicated automated test.

Priority: P0 critical · P1 important · P2 secondary · P3 nice-to-have.

---

## Summary counts

| Status | Count |
|---|---:|
| TESTED | 59 |
| IMPLEMENTED | 9 |
| PARTIAL | 29 |
| BACKEND_ONLY | 8 |
| UI_ONLY | 2 |
| NOT_STARTED | 9 |
| BLOCKED | 8 |
| PRODUCTION_VERIFIED | 0 |
| **Total** | **124** |

---

## A. Authentication and user settings

| ID | Phase | Module | Feature | Frontend | Backend API | Database | Provider | Actual functionality | Tests | Missing | Dependencies | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AUTH-001 | 6 | Auth | Register | `/register` | `POST /auth/register` | Supabase Auth + `user_profiles` | Supabase | Creates account; redirects to `/watchlists` ignoring `?redirect=` | BE `authLifecycle`, `phase6` | Register redirect preservation | Supabase | P1 | TESTED |
| AUTH-002 | 6 | Auth | Login | `/login` | `POST /auth/login` | Supabase Auth | Supabase | Session tokens in localStorage | BE | — | Supabase | P0 | TESTED |
| AUTH-003 | 6 | Auth | Refresh / session restore | `AuthProvider` | `POST /auth/refresh`, `GET /auth/session` | Supabase Auth | Supabase | Restores session on load | BE | Server-side route gate | Supabase | P0 | TESTED |
| AUTH-004 | 6 | Auth | Logout | Header | `POST /auth/logout` | — | Supabase | Clears client session | BE | — | — | P1 | TESTED |
| AUTH-005 | 6 | Auth | Forgot / reset password | `/forgot-password`, `/reset-password` | matching auth routes | Supabase Auth | Supabase | Email recovery flow | BE | In-app password change | Supabase email | P1 | TESTED |
| AUTH-006 | 6 | User | Profile read/update | `/settings/profile` | `GET/PATCH /users/me` | `user_profiles` | — | Profile form | BE | — | Auth | P1 | TESTED |
| AUTH-007 | 6 | User | Preferences persist | `/settings/preferences` | `GET/PATCH /users/me/preferences` | `user_preferences` | — | Saves exchange/currency/period/theme/landing/density | BE | Theme/landing/density not applied in UI | Auth | P1 | PARTIAL |
| AUTH-008 | 6 | User | Delete account | `/settings/security` | `DELETE /users/me` | profiles + auth | Supabase | Account deletion form | BE | — | Auth | P1 | TESTED |
| AUTH-009 | 6 | Auth | Next.js route middleware | none | — | — | — | No `frontend/middleware.ts`; pages reachable, API enforces 401 | none | Server route protection | Next.js | P1 | NOT_STARTED |
| AUTH-010 | 6 | Auth | In-app password change | Security page links to forgot-password | reset flow only | — | Supabase | No dedicated change-password form | none | Change while logged in | Auth | P2 | NOT_STARTED |

## B. Market data and instruments

| ID | Phase | Module | Feature | Frontend | Backend API | Database | Provider | Actual functionality | Tests | Missing | Dependencies | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| MKT-001 | 2 | Market | Instrument search | `/stocks`, search widgets | `GET /stocks/search` | disk cache + optional `market_instruments` | Angel scrip / seed | Autocomplete search | BE `marketRoutes` | PG not always authoritative on cold start | Instrument ingest | P0 | TESTED |
| MKT-002 | 2 | Market | Live/delayed quotes | `/market`, stock header | `GET /stocks/:symbol/quote` | optional observation upsert | Angel, Yahoo | Quote with provenance | BE | Live market-hours verification this pass | Angel/Yahoo | P0 | TESTED |
| MKT-003 | 2 | Market | Historical OHLCV | Stock chart | `GET /stocks/:symbol/history` | `market_daily_observations` read-through | Angel, Yahoo | Interval history | BE | Scheduled EOD depends on worker flag | Providers | P0 | TESTED |
| MKT-004 | 2 | Market | Market overview | Home, `/market` | `GET /market/overview` | — | Angel/Yahoo | Index/overview bar | BE | Breadth/FII-DII unavailable | Providers | P0 | TESTED |
| MKT-005 | 2 | Market | Provider status | Home/market | `GET /market/providers` | — | Angel/Yahoo | Provider health snapshot | BE | — | Providers | P1 | TESTED |
| MKT-006 | 7 | Market | Benchmark history | Performance section | `GET /market/benchmark-history` | — | Yahoo/Angel | Benchmark series for performance | BE `stockDetail` | Query validation weak | Providers | P1 | TESTED |
| MKT-007 | 2b | Data | Canonical instruments API | Stock detail via `useCanonicalInstrument` | `GET /instruments`, `GET /instruments/:id` | `instruments`, `instrument_listings` | ingest/backfill | Search/get canonical identity | BE `instrumentsRoutes` | Frontend still uses legacy search on `/stocks` | Migration 11 apply UNVERIFIED | P1 | TESTED |
| MKT-008 | 2b | Data | Instrument quote/history/observations | Stock header quote | `/instruments/:id/quote` etc. | `market_observations` | providers | Canonical quote path when id resolves | BE | Dual path with legacy quotes | Canonical id | P1 | PARTIAL |
| MKT-009 | 2b | Data | Data freshness API + banner | `DataFreshnessBanner` | `GET /data/freshness/:instrumentId` | datasets/freshness service | — | Banner on stock detail | BE `staleData` | Not on all financial widgets | Canonical instrument | P1 | TESTED |
| MKT-010 | 5 | Market | Market breadth | `/market` | overview payload | — | none | Nulls + `unavailable` | none dedicated | Licensed breadth feed | — | P2 | BLOCKED |
| MKT-011 | 5 | Market | FII/DII activity | `/market` | overview payload | — | none | Nulls + note | none dedicated | Licensed institutional feed | — | P2 | BLOCKED |
| MKT-012 | 10 | Market | FX conversion | Portfolio valuation | internal FX service | — | Yahoo FX | Explicit statuses; no hardcoded 84 | BE `fxCurrency` | Live FX UNVERIFIED this pass | Yahoo | P0 | TESTED |
| MKT-013 | 2 | Market | Instrument ingest | none (ops) | `POST /stocks/ingest`, `GET /stocks/ingest/status` | instrument stores | Angel | Any logged-in user can ingest; status public | BE | Admin authz | Auth | P0 | PARTIAL |
| MKT-014 | 2b | Data | Canonical historical ingest | none | `POST /instruments/:id/ingest/historical-prices` | observations/jobs | providers | Auth required | BE partial | Admin authz | Worker/DB | P1 | BACKEND_ONLY |

## C. Stock detail and company intelligence

| ID | Phase | Module | Feature | Frontend | Backend API | Database | Provider | Actual functionality | Tests | Missing | Dependencies | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| STK-001 | 7 | Stock | Stock detail page | `/stocks/[exchange]/[symbol]` | resolve/profile/quote/history | instruments | market | Tabbed company workspace | BE `stockDetail`, UAT | Dual quote path | MKT-* | P0 | TESTED |
| STK-002 | 7 | Stock | Company profile | Overview tab | `GET /stocks/:symbol/profile` | — | Yahoo | Profile fields | BE | — | Yahoo | P0 | TESTED |
| STK-003 | 7 | Stock | Performance analytics | Performance tab | `GET /stocks/:symbol/performance` | history | providers | Returns, CAGR, vol, drawdown | BE | Chart click does not navigate | History | P1 | TESTED |
| STK-004 | 7 | Stock | Price/volume chart | Overview | history API | — | providers | SVG chart with ranges | none FE | Frontend tests | History | P1 | IMPLEMENTED |
| STK-005 | 4/2b | Stock | Shareholding | Shareholding tab | `GET /stocks/:symbol/shareholding` and instruments variant | announcements only | news/announcements | Filings or unavailable; `structuredPattern: null` | BE `instrumentsRoutes` | Structured % | Licensed feed | P1 | BLOCKED |
| STK-006 | 4 | Stock | Segment financials | `SegmentSection` | `GET /financial/:symbol/segments` | — | none | Always `unavailable`, empty segments | BE `phase4RiskAndCopilot` | Real segment provider | — | P2 | BLOCKED |
| STK-007 | 2b | Stock | Corporate actions timeline | Actions tab | `GET /stocks/:symbol/corporate-actions` | `corporate_actions` + announcements fallback | CA sync | Lists actions; empty/error honest | BE `corporateActionAdjustment` | Full adjusted-price productization | Worker/DB | P1 | PARTIAL |
| STK-008 | 8 | Stock | Stock news & announcements | News tab | `/stocks/:symbol/news`, `/announcements` | news tables | NSE/BSE/Google | Lists + links | BE `phase8News` | — | News ingest | P1 | TESTED |
| STK-009 | 4 | Stock | Company risk tab | Risk tab | `/risk/company/:id` | `red_flags` | financials | Deterministic flags | BE phase4 | Shareholding rules unavailable | Financials | P1 | PARTIAL |
| STK-010 | 4 | Stock | AI research panel | AI tab | `POST /ai/research` | optional usage logs | Gemini | Evidence-bounded research when enabled | BE `aiResearch` | Requires `AI_RESEARCH_ENABLED` | Gemini | P1 | TESTED |

## D. Financial intelligence

| ID | Phase | Module | Feature | Frontend | Backend API | Database | Provider | Actual functionality | Tests | Missing | Dependencies | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| FIN-001 | 3 | Financial | Statements | Financials tab | `GET /financial/:symbol/statements` | Yahoo + memory; durable table exists | Yahoo | Annual/quarterly statements | BE `financialRoutes` | Durable statements not primary UI path | Yahoo | P0 | TESTED |
| FIN-002 | 3 | Financial | Ratios / analysis | Fundamentals | `GET /financial/:symbol/analysis` | screener metrics optional | Yahoo | Deterministic ratios | BE | — | Yahoo | P0 | TESTED |
| FIN-003 | 3 | Financial | Health score | HealthScoreCard | `GET /financial/:symbol/health-score` | — | Yahoo | 0–100 score | BE `healthScore` | — | Analysis | P1 | TESTED |
| FIN-004 | 3 | Financial | Valuation history | Valuation tab | `GET /financial/:symbol/valuation-history` | — | Yahoo/history | Historical multiples | none dedicated in `financialRoutes.test` | Dedicated route test | History | P1 | IMPLEMENTED |
| FIN-005 | 2b | Financial | Durable statement sync job | none | worker `FINANCIAL_STATEMENT_SYNC` | `financial_statements` | Yahoo | Job handler exists | BE jobs smoke | UI consumption | Worker enabled | P1 | BACKEND_ONLY |
| FIN-006 | 3 | Financial | Screener financials ingest CLI | none | `ingest:screener` script | `financial_screener_metrics` | Yahoo | Offline/ops ingest | BE `screenerRepository` | Scheduled ingest | Yahoo/DB | P1 | IMPLEMENTED |

## E. Screener, compare, watchlists, favorites

| ID | Phase | Module | Feature | Frontend | Backend API | Database | Provider | Actual functionality | Tests | Missing | Dependencies | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SCR-001 | 5/11 | Screener | Run screen | `/screener` | `POST /screener/run` | screener SQL functions | metrics table | Filter groups, sort, page | BE `phase11`, `screener` | Requires DB metrics | DB | P0 | TESTED |
| SCR-002 | 5 | Screener | NL interpret | `/screener` | `POST /ai/screener/interpret` | — | Gemini | Interprets query to filters | BE | AI flag | Gemini | P1 | TESTED |
| SCR-003 | 11 | Screener | Saved screens | `/screener/saved` | `/screener/saved*` | `saved_screens`, `screener_runs` | — | CRUD, duplicate, run | BE | — | Auth | P1 | TESTED |
| SCR-004 | 3 | Screener | Phase 3 filters | Screener + compare deep link | SQL `20261229140000` | filter functions | — | sector/industry/valuation/returns | BE phase11 | Migration apply UNVERIFIED | DB | P1 | PARTIAL |
| SCR-005 | 12 | Screener | Compare → screener similar | Compare link + screener `useEffect` | — | — | — | Reads `?sector=` / `?industry=` and sets filters | none FE | Auto-run optional | SCR-001 | P2 | IMPLEMENTED |
| CMP-001 | 12 | Compare | Multi-company compare | `/compare` | `POST /compare` | — | financials/quotes | Metric table | BE `phase12Compare` | Defaults TCS/INFY | Financials | P0 | TESTED |
| CMP-002 | 12 | Compare | Peers / benchmarks / history | Compare page | `/compare/peers`, `/benchmarks`, `/history` | — | market/financials | Cards and chart; failures can be swallowed | BE | Stronger error UI | Providers | P1 | TESTED |
| CMP-003 | 12 | Compare | AI comparison | Compare page | `POST /compare/ai-analysis` | — | Gemini | Narrative comparison | BE | AI flag | Gemini | P1 | TESTED |
| CMP-004 | 12 | Compare | Saved comparisons | `/compare/saved` | `/compare/saved*` | `saved_comparisons` | — | List/open/duplicate/delete | BE | Not in main nav; save modal lacks login gate | Auth | P1 | TESTED |
| WL-001 | 6 | Watchlists | Watchlist CRUD + items | `/watchlists`, detail | `/watchlists*` | `watchlists`, `watchlist_items` | quotes | Named lists, add/remove | BE `phase6` | Reorder body validation gap | Auth | P0 | TESTED |
| WL-002 | 8 | Watchlists | Watchlist news | Watchlist detail | `GET /users/me/watchlist-news` | news | news | Watchlist news section | BE phase8 | Query validation | News | P1 | TESTED |
| FAV-001 | 6 | Favorites | Favorites | `/favorites` | `/favorites*` | `user_favorites` | quotes | Star/unstar | BE phase6 | Login link omits redirect | Auth | P1 | TESTED |

## F. News, announcements, calendar

| ID | Phase | Module | Feature | Frontend | Backend API | Database | Provider | Actual functionality | Tests | Missing | Dependencies | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NEWS-001 | 8 | News | Market news feed | `/news` | `GET /news` | `news_items` | Google RSS | Paginated feed + category filter | BE phase8 | Auto ingest on default boot | Ingest | P1 | TESTED |
| NEWS-002 | 8 | News | News summarize | News cards | `GET /news/:id/summarize` | — | Gemini | Optional summary | BE | AI flag | Gemini | P2 | TESTED |
| NEWS-003 | 8 | News | News ingest | none | `POST /news/ingest` | `news_ingestion_runs` | NSE/BSE/Google | Any authenticated user | BE | Admin authz; default scheduler | Providers | P0 | PARTIAL |
| NEWS-004 | 2b | News | Scheduled news sync | none | worker `NEWS_SYNC` | jobs | providers | Only if worker enabled and interval > 0 | BE jobs | Default off | Worker | P1 | PARTIAL |
| ANN-001 | 8 | Announcements | Feed + detail | `/announcements`, `/announcements/[id]` | `/announcements*` | `corporate_announcements` | NSE/BSE | List, detail, summarize | BE phase8 | — | Ingest | P1 | TESTED |
| CAL-001 | 5 | Calendar | Event list UI | `/calendar` | `GET /calendar/events` | `investment_events` | CA/announcements ingest | Month/list views | none dedicated | Often empty without ingest | DB/ingest | P1 | PARTIAL |
| CAL-002 | 5 | Calendar | Symbol event ingest | none (empty-state cites API) | `GET /calendar/events/ingest/:symbol` | `investment_events` | corporate actions | **Unauthenticated GET mutates** | none | Auth + POST; UI trigger | CA data | P0 | BACKEND_ONLY |
| CAL-003 | 5 | Calendar | Subscriptions | API client exists; page unused | `GET/POST /calendar/subscriptions` | `event_subscriptions` | — | Backend present | none | UI | Auth | P1 | BACKEND_ONLY |
| CAL-004 | 5 | Calendar | Reminders | API client exists; page unused | `GET/POST /calendar/reminders` | `event_reminders` | — | Backend present; delivery of reminders unverified | none | UI + delivery job | Auth | P1 | BACKEND_ONLY |

## G. Alerts and notifications

| ID | Phase | Module | Feature | Frontend | Backend API | Database | Provider | Actual functionality | Tests | Missing | Dependencies | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ALT-001 | 9 | Alerts | Alert CRUD / enable | `/alerts`, stock modal | `/alerts*` | `alert_rules` | — | Create/list/edit for core types | BE phase9 | UI omits phase 5 types | Auth | P0 | TESTED |
| ALT-002 | 9 | Alerts | Price / % / volume evaluation | scheduler | internal | quotes | Angel/Yahoo | Deterministic evaluation | BE phase9 | Live quotes UNVERIFIED | Market | P0 | TESTED |
| ALT-003 | 9 | Alerts | Financial / news / announcement alerts | `/alerts` | same | financials/news | Yahoo/news | Evaluated | BE phase9 | — | Data freshness | P1 | TESTED |
| ALT-004 | 5 | Alerts | `corporate_event` alerts | no create UI | API/DB allow type | alert check constraints | calendar | Evaluator always skips | none | Evaluation + UI | Calendar | P1 | PARTIAL |
| ALT-005 | 5 | Alerts | `watchlist_metric` alerts | no create UI | API/DB allow type | same | financials | Dispatches to single-symbol financial evaluator | none | True watchlist-wide evaluation | Watchlists | P1 | PARTIAL |
| ALT-006 | 9 | Alerts | Background scheduler | none | in-process 60s | — | — | Always starts outside test; env flags ignored | BE partial | Env wiring; multi-instance lock | Process | P1 | PARTIAL |
| ALT-007 | 9 | Alerts | Manual global evaluate | Alerts page button | `POST /alerts/evaluate` | — | — | Any user can evaluate **all** rules | BE | Scope to admin or self | Auth | P0 | PARTIAL |
| ALT-008 | 9 | Notifications | In-app notification center | `/notifications`, header badge | `/notifications*` | `notifications` | — | List, read, delete, unread count | BE phase9 | — | Alerts | P0 | TESTED |
| ALT-009 | 9 | Notifications | Preference API | API exists; settings UI static | `GET/PATCH /notifications/preferences` | `user_alert_preferences` | — | Stored; evaluator ignores category flags | BE phase9 | Enforcement + real settings UI | Auth | P1 | PARTIAL |
| ALT-010 | 9 | Notifications | Email delivery | Settings badge “Disabled” | none | `notification_deliveries` | Resend unused | No sender implementation | none | Resend/SMTP worker | Provider | P1 | NOT_STARTED |
| ALT-011 | 5 | Notifications | Push delivery | none | none | channel check includes `push` | none | Schema only | none | Entire pipeline | — | P3 | NOT_STARTED |
| ALT-012 | 9 | Alerts | Silent empty list on DB error | `/alerts` | list rules | `alert_rules` | — | PostgREST failure returns `{ rules: [], total: 0 }` | none | Fail closed with error | DB | P0 | PARTIAL |

## H. Portfolio

| ID | Phase | Module | Feature | Frontend | Backend API | Database | Provider | Actual functionality | Tests | Missing | Dependencies | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| PF-001 | 10 | Portfolio | Portfolio CRUD | `/portfolio` | `/portfolios*` | `portfolios` | — | Create/list/rename/delete | BE phase10 | — | Auth | P0 | TESTED |
| PF-002 | 10 | Portfolio | Transaction ledger | Detail + modal | transactions CRUD | `portfolio_transactions` | — | BUY/SELL/DIVIDEND/etc.; short-sell reject | BE | — | Quotes | P0 | TESTED |
| PF-003 | 10 | Portfolio | Holdings / summary / allocation / performance | Detail tabs | matching GETs | snapshots optional | quotes/FX | Valuation and charts | BE | — | Market | P0 | TESTED |
| PF-004 | 10 | Portfolio | CSV import/export | ImportExportModal | preview/confirm/export | transactions | — | Generic CSV | BE | Broker-native parsers | Auth | P1 | TESTED |
| PF-005 | 5 | Portfolio | XIRR | Intelligence panel | `GET .../performance/xirr` | transactions | — | Engine + API + UI | BE phase5 unit | OpenAPI missing | Ledger | P1 | TESTED |
| PF-006 | 5 | Portfolio | TWR | Intelligence panel | `GET .../performance/twr` | transactions/history | quotes | Engine + API; UI range fixed `1Y` | BE phase5 unit | Range control; OpenAPI | History | P1 | PARTIAL |
| PF-007 | 5 | Portfolio | Portfolio risk analytics | Intelligence panel | `GET .../risk` | holdings/history | quotes | Concentration/vol; beta blocked | BE partial | Beta; OpenAPI | History | P1 | PARTIAL |
| PF-008 | 5 | Portfolio | Capital gains / tax lots | Intelligence panel | `.../tax/capital-gains`, `.../tax/lots` | `tax_*` | — | Preliminary FIFO estimates | BE phase5 unit | OpenAPI; durable apply UNVERIFIED | Migration 16 | P1 | PARTIAL |
| PF-009 | 5 | Portfolio | Dividends | Intelligence panel | `GET .../dividends` | `dividend_*` | CA/ledger | Receipts + event sync partial | none dedicated | OpenAPI; RLS on `dividend_events` | Migration 16 | P1 | PARTIAL |
| PF-010 | 5 | Portfolio | Broker accounts | Intelligence panel list | brokers CRUD | `broker_accounts` | — | Labels + consolidation; create body unvalidated | none dedicated | Parsers; OpenAPI; memory fallback on DB fail | Auth | P1 | PARTIAL |
| PF-011 | 5 | Portfolio | Consolidated holdings | API | `GET .../holdings/consolidated` | brokers/txns | — | Backend | none | UI; OpenAPI | Brokers | P2 | BACKEND_ONLY |
| PF-012 | 5 | Portfolio | Import reconciliation | API | `GET .../import/reconciliation` | import batches | — | Ledger vs holdings | none | Broker parsers; UI | Import | P2 | BACKEND_ONLY |
| PF-013 | 5 | Portfolio | Mutual funds | kind field | allocation bucket | `instrument_kind` | none | No NAV pricing | none | NAV provider | Licensed/NAV | P2 | BLOCKED |
| PF-014 | 5 | Portfolio | ETFs | asset type | existing quotes | instruments | market | Uses equity-like quotes | none dedicated | Dedicated ETF analytics | Market | P2 | PARTIAL |
| PF-015 | 5 | Portfolio | Broker statement parsers | none | none | — | brokers | Not started | none | Zerodha/Groww/etc. | Broker APIs | P2 | NOT_STARTED |

## I. AI research, copilot, risk, valuation

| ID | Phase | Module | Feature | Frontend | Backend API | Database | Provider | Actual functionality | Tests | Missing | Dependencies | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AI-001 | 4 | AI | One-shot research | Research quick lookup, stock AI tab | `POST /ai/research` | optional logs | Gemini | Evidence-bounded | BE `aiResearch` | Default AI off | Gemini | P1 | TESTED |
| RES-001 | 13 | Research | Projects / reports / notes / evidence | `/research*` | `/research*` | research tables | financials | Workbench CRUD | BE phase13 | Peers/news tabs unimplemented | Auth | P1 | TESTED |
| RES-002 | 13 | Research | PDF/CSV export | Report page | export endpoints | reports | — | Downloads | BE phase13 | — | Auth | P1 | TESTED |
| RES-003 | 13 | Research | Templates | `/research/templates` | `GET /research/templates` | — | — | Template list/create from template | BE | — | Auth | P2 | TESTED |
| COP-001 | 4 | Copilot | Sessions + messages | `/copilot` | `/copilot/sessions*` | `research_sessions/messages` | Gemini | Multi-turn when authed | BE phase4 | Delete button not auth-gated in UI | Auth/Gemini | P1 | TESTED |
| COP-002 | 4 | Copilot | Document upload/analyze | Copilot page | `/copilot/documents*` | `document_uploads` | Gemini/PDF | 10MB PDF; table extract may be unavailable | BE phase4 | — | Storage/DB | P1 | TESTED |
| COP-003 | 4 | Copilot | Analysis products | Copilot page partial | quarterly/news/explain/bull-bear/peers/risk | — | Gemini/financials | Quarterly wired; other products API-complete | BE phase4 | Full UI for every product | Gemini | P1 | PARTIAL |
| RSK-001 | 4 | Risk | Company red flags | `/risk`, stock tab | `/risk/company*` | `red_flags` | financials | Public evaluate/read | BE phase4 | Loading state; auth optional by design | Financials | P1 | TESTED |
| RSK-002 | 4 | Risk | Shareholding/pledge rules | copy on risk page | rules engine | — | none | Explicitly unavailable | BE phase4 | Licensed feed | Feed | P2 | BLOCKED |
| RSK-003 | 4 | Risk | Portfolio critical-flag notifications | none | none | — | — | Documented unimplemented | none | Notification hook | Alerts | P2 | NOT_STARTED |
| VAL-001 | 4 | Valuation | Financial inputs | `/valuation` | `GET /valuation/company/:id/financial-inputs` | — | Yahoo financials | Public inputs | BE phase4Valuation | — | Financials | P1 | TESTED |
| VAL-002 | 4 | Valuation | Model CRUD / calculate / reproduce | `/valuation` | `/valuation/models*` | `valuation_*` | — | Auth required to save | BE phase4Valuation | Consensus EPS unavailable (honest) | Auth/DB | P1 | TESTED |
| VAL-003 | 4 | Valuation | Sensitivity / scenarios / peers | `/valuation` | matching POSTs/GET | models | peers | Studio actions | BE | — | Auth | P1 | TESTED |

## J. Data platform, jobs, cache, ops

| ID | Phase | Module | Feature | Frontend | Backend API | Database | Provider | Actual functionality | Tests | Missing | Dependencies | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| DAT-001 | 2b | Data | Canonical schema | — | — | migration 11 | — | Tables/functions in repo | BE inventory partial | Apply UNVERIFIED | Supabase | P0 | IMPLEMENTED |
| DAT-002 | 2b | Data | Ingestion job queue | admin API | `/admin/ingestion/jobs*` | `ingestion_jobs` + RPCs | — | Claim/complete/retry | BE `financialDataJobs` | Admin role; OpenAPI present | Worker | P1 | TESTED |
| DAT-003 | 2b | Data | Job worker + scheduler | none | env-gated | jobs | — | Off unless `FINANCIAL_DATA_WORKER_ENABLED` | BE smoke | Safe defaults/docs | Env | P1 | PARTIAL |
| DAT-004 | 2b | Data | EOD observation batch | admin trigger | `POST /admin/ingestion/jobs/eod-batch` | observations | providers | Handler exists | BE partial | Authz; schedule | Worker | P1 | BACKEND_ONLY |
| DAT-005 | 2b | Data | Data quality checks | admin list | `GET /admin/data-quality` | `data_quality_checks` | — | List API | BE `dataQuality` limited | Hot-path enforcement | Jobs | P1 | PARTIAL |
| DAT-006 | 2b | Data | Quote reconciliation | none | env flag default false | quality | Angel+Yahoo | Helper exists | none dedicated | Enablement | Providers | P2 | PARTIAL |
| DAT-007 | 2b | Data | Provider registry/health | `/data/providers` unused by main UI | `GET /data/providers`, admin health | `data_providers` | adapters | Public + admin | BE instruments | Frontend ops UI | DB | P2 | IMPLEMENTED |
| DAT-008 | 2b | Data | Dual instrument/history models | mixed clients | stocks + instruments | both table families | — | Both live | BE both | Cutover | Migrations | P1 | PARTIAL |
| DAT-009 | 2b | Data | Shareholding ingest job | none | not in worker HANDLERS | — | none | `runShareholdingIngestion` unwired | none | Wire or remove | Feed | P3 | NOT_STARTED |
| CCH-001 | 2 | Cache | Memory cache | — | cache stats financial | — | — | Stampede-safe memory cache | BE `memoryCache` | — | — | P1 | TESTED |
| CCH-002 | 2 | Cache | Redis L2 | none | none | — | Redis | `isRedisOperational` always false | none | Redis client + env | Redis | P2 | NOT_STARTED |
| OPS-001 | 1 | Ops | Health / ready / dependencies | Home `ApiStatus` | `/health*` | DB ping | — | Ready fails closed on DB | BE `health` | — | Supabase | P0 | TESTED |
| OPS-002 | 1 | Ops | Metrics | none | `GET /metrics` | — | — | Process metrics | none dedicated | Auth optional | — | P2 | IMPLEMENTED |
| OPS-003 | 14 | Ops | OpenAPI / docs UI | none | `/docs`, `/openapi.json` | — | — | Served; contract test currently fails | BE `docs`, `apiContract` **failing** | Document Phase 5 + calendar | Routes | P0 | PARTIAL |
| OPS-004 | 1 | Ops | CI pipeline | — | — | — | GitHub | lint/typecheck/backend test/build | CI config | Frontend tests; currently red | Repo | P0 | PARTIAL |
| OPS-005 | 1 | Ops | Frontend automated tests | none | — | — | — | Zero test files/scripts | none | Harness | — | P1 | NOT_STARTED |
| OPS-006 | P1 | Ops | Live JWT RLS matrix | none | — | RLS | Staging | Test skips without env; no write matrix | `liveRlsIsolation` skip | Staging project + real assertions | Staging | P0 | BLOCKED |
| OPS-007 | P1 | Ops | Migration apply evidence 10–16 | none | — | all new tables | Supabase | P1 probe covered older tables only | inventory tests | Staging apply | Supabase | P0 | BLOCKED |
| ADM-001 | 2b | Admin | Admin financial-data APIs | none | `/admin/*` | jobs/quality | — | Any authenticated user | BE partial | Role gate + body validation | Auth | P0 | PARTIAL |
| UI-001 | 1 | Shell | Home page | `/` | health + market overview | — | market | Marketing + live overview | none FE | Copy still Phase 2-centric | Market | P2 | IMPLEMENTED |
| UI-002 | 1 | Shell | Dashboard | `/dashboard` | none | — | — | Placeholder only; not in nav | none | Real dashboard | Portfolio/watchlists | P1 | UI_ONLY |
| UI-003 | 1 | Shell | Site header / mobile nav | layout | notifications unread | — | — | Auth-aware links | none FE | Saved compare link; dashboard | Auth | P2 | IMPLEMENTED |
| UI-004 | 6 | Shell | Apply saved theme/landing | settings save only | preferences API | `user_preferences` | — | Values stored, shell stays dark/static | none | Consume preferences | AUTH-007 | P2 | UI_ONLY |

---

## Features without tests

**32** inventory rows have no backend automated test (`none`, `none FE`, `none dedicated`, or skip-only). Frontend has **zero** tests, so every UI behavior is frontend-untested even when backend is `TESTED`.

## External provider dependent features (38)

AUTH-001–005, MKT-001–006, MKT-012, STK-002–003, STK-008, STK-010, FIN-001–004, FIN-006, SCR-002, CMP-001–003, NEWS-001–003, ANN-001, ALT-002–003, AI-001, COP-001–003, VAL-001, CAL-001 (indirect), PF-003 (quotes/FX).

## Notes on status assignment

- `TESTED` requires backend automated coverage of the primary API/engine path.
- `BLOCKED` is used when a licensed or external feed is required and the code honestly refuses to fabricate data, or when staging apply/RLS cannot be executed from this workspace.
- Live quote correctness during market hours is **UNVERIFIED** in this audit even for `TESTED` market features.
