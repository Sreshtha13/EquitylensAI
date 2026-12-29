# EquityLensAI — Complete Repository Audit

**Date:** 2026-12-29  
**Branch observed:** `phase_2-core_product` (HEAD `cf8837f` “phase 5”)  
**Scope:** Read-only inspection of frontend, backend, shared contracts, SQL migrations, providers, jobs, tests, and documentation. No application source was modified.  
**Auditor:** Cursor Agent (source review + local Vitest run)  
**Companion documents:**

- [02-feature-inventory.md](./02-feature-inventory.md)
- [03-frontend-backend-mapping.md](./03-frontend-backend-mapping.md)
- [04-technical-debt.md](./04-technical-debt.md)
- [05-missing-features.md](./05-missing-features.md)
- [06-prioritized-implementation-backlog.md](./06-prioritized-implementation-backlog.md)

This audit supersedes stale claims in earlier reports where source now differs. Prior P0/P1 reports remain useful for historical evidence, but they predate migrations 11–16 and Phase 3–5 product surfaces.

---

## 0. Method and verification limits

| Check | Result |
|---|---|
| Source inspection | Frontend `app/`, `services/api/`, `hooks/`, `components/`; backend `src/routes`, `src/modules`, jobs, auth; all 16 SQL migrations; 45 backend test files |
| Local backend tests | `npm run test -w @equitylensai/backend` on 2026-12-29: **365 passed, 2 failed, 367 total** (45 files) |
| Live provider / market-hours quotes | **UNVERIFIED** in this pass |
| Live Supabase migration apply | **UNVERIFIED** — no staging apply evidence for migrations 10–16 |
| Browser E2E | **UNVERIFIED** — no Playwright/Cypress; frontend has zero tests |
| Production deployment | **UNVERIFIED** — nothing is marked `PRODUCTION_VERIFIED` |

Statuses used: `NOT_STARTED` · `UI_ONLY` · `BACKEND_ONLY` · `PARTIAL` · `IMPLEMENTED` · `TESTED` · `PRODUCTION_VERIFIED` · `BLOCKED`.

`TESTED` means automated backend tests cover the path. It does **not** mean production-verified.

---

## 1. Executive summary

EquityLensAI is a TypeScript monorepo: Next.js 15 App Router frontend, Express `/api/v1` backend, `@equitylensai/shared` contracts, and Supabase PostgreSQL via PostgREST. The product surface is broad: market data, stock research, financials, AI research, screener, comparison, watchlists, news, alerts, portfolios, copilot, risk, valuation, calendar, and Phase 5 portfolio intelligence.

The core authenticated research loop (search → stock detail → financials → watchlist → alerts → portfolio ledger) is implemented and covered by backend tests. Several later surfaces are wired but incomplete. Two automated contract/schema tests currently fail. Persistence for HTTP APIs uses the Supabase **service role**, so tenant isolation depends on application `user_id` filters rather than JWT RLS.

| Dimension | Assessment |
|---|---|
| Frontend pages | 35 App Router pages; no `middleware.ts`; client-side auth gates only |
| Backend routes | 26 route modules under `/api/v1` (also mounted at `/`) |
| Database | 16 SQL migrations; dual instrument/history models |
| Backend tests | 45 files; **2 currently failing** |
| Frontend tests | **None** |
| Redis | Memory-only `CacheManager`; `redisOperational` never true |
| Email/push | Preferences and schema exist; **no sender** |
| Live RLS | `liveRlsIsolation.test.ts` skips unless staging env is set; current body does not perform two-user writes |

---

## 2. Repository topology

```text
EquityLensAI/
├── frontend/                 Next.js 15 (35 pages, 18 API client modules, 0 tests)
├── backend/                  Express API, Vitest, financial-data jobs
├── packages/shared/          Shared Zod/domain contracts
├── supabase/migrations/      16 forward-only SQL files
├── docs/                     Architecture, phase reports, prior audits
├── .github/workflows/ci.yml  lint, typecheck, backend tests, builds
└── docker-compose.yml, render.yaml
```

Request flow: Browser → Next.js → `frontend/services/api/client.ts` → Express middleware → route modules → services → repositories / providers → PostgREST or external HTTP.

---

## 3. What is implemented and working (source + tests)

### 3.1 Market data and stock research

- Instrument search, quotes, history, profile, performance: `backend/src/routes/stocksRoutes.ts`, `marketService`, Angel One + Yahoo.
- Canonical instruments, freshness, instrument quote: `instrumentsRoutes.ts`, `dataRoutes.ts`, `useCanonicalInstrument`.
- Stock detail page composes legacy stocks APIs and canonical instrument APIs.
- Market overview and provider status: `marketRoutes.ts`, `frontend/app/market/page.tsx`.
- Provenance and non-fabrication: FX tests, financial null handling, market error paths.

Evidence: `marketRoutes.test.ts`, `stockDetail.test.ts`, `instrumentsRoutes.test.ts`, `fxCurrency.test.ts`, `phase18UatJourneys.test.ts`.

### 3.2 Financial analysis

- Statements, ratios, health score, valuation history: `financialRoutes.ts`, `financialService.ts`.
- Deterministic calculators: `ratioCalculators.test.ts`, `healthScore.test.ts`.
- Segment endpoint exists and **honestly returns unavailable** (`segmentFinancialsService.ts`).

### 3.3 Auth, watchlists, favorites, private data

- Register/login/refresh/logout/session/forgot/reset: `authRoutes.ts`, `authService.ts`.
- Watchlists, favorites, profile, preferences: Phase 6 routes and tests.
- Memory persistence only when `NODE_ENV=test` (`db/persistence.ts`).
- Cross-user isolation tests: `securityCrossUser.test.ts`.

### 3.4 Screener, compare, research workbench

- Screener run, NL interpret, saved screens, Phase 3 filter fields.
- Compare, peers, benchmarks, history, AI comparison, saved sets.
- Research projects, reports, notes, evidence, PDF/CSV export.

Evidence: `phase11Screener.test.ts`, `screener.test.ts`, `phase12Compare.test.ts`, `phase13Research.test.ts`.

### 3.5 News, announcements, alerts, notifications

- News/announcement feeds, stock-scoped news, optional Gemini summaries.
- Alert CRUD and evaluation for `price`, `percentage_change`, `volume`, `financial_metric`, `announcement`, `news`.
- In-app notifications and unread badge.

Evidence: `phase8News.test.ts`, `phase9AlertsNotifications.test.ts`.

### 3.6 Portfolio ledger (Phase 10)

- Multi-portfolio CRUD, transactions, holdings, allocation, performance, CSV import/export.
- Evidence: `phase10Portfolio.test.ts`.

### 3.7 Phase 2 financial-data module

- Canonical tables in `20261228120000_financial_data_foundation.sql`.
- Job worker/scheduler, EOD batch, retry RPC, freshness API, admin job endpoints.
- Worker starts only when `FINANCIAL_DATA_WORKER_ENABLED=true` (default **false**).

Evidence: `financialDataJobs.test.ts`, `staleData.test.ts`, `corporateActionAdjustment.test.ts`.

### 3.8 Phase 4 copilot, risk, valuation (backend)

- Authenticated copilot sessions, documents, analysis products.
- Deterministic red-flag engine (shareholding rules unavailable by design).
- Valuation studio models, calculate, reproduce, sensitivity, scenarios.

Evidence: `phase4RiskAndCopilot.test.ts`, `phase4Valuation.test.ts`.

---

## 4. Partially implemented

| Area | Current state | Gap |
|---|---|---|
| Stock detail quotes | Canonical quote when instrument resolves; legacy fallback | Dual identity models remain active |
| Shareholding | Filings or `unavailable`; no fabricated % | Licensed structured feed missing (`BLOCKED`) |
| Corporate actions | Table + list API + adjustment helper | Adjustment pipeline still partial |
| Financial statements durability | `financial_statements` table + sync job | Live UI still Yahoo + in-memory cache (`docs/phase4-limitations.md`) |
| Calendar | `/calendar` lists `GET /calendar/events` | Subscriptions/reminders unused; empty state tells users to call ingest API |
| Portfolio intelligence | XIRR/TWR/tax/dividends/brokers APIs + panel | TWR range frozen at `1Y`; weak loading/error; MF NAV and broker parsers missing |
| Copilot / risk / valuation UI | Pages call Phase 4 APIs | Risk page has no loading state; valuation consensus EPS hardcoded unavailable |
| Alert preferences | Stored and exposed via API | Evaluator only checks `inAppEnabled` |
| Jobs | Durable queue + SKIP LOCKED RPC | Worker off by default; news not ingested on default boot |
| Dual cache docs | Comments describe Redis L2 | Implementation is memory-only |
| Preferences | Saved via API | Theme, landing page, density never applied in shell |
| Research workspace | Reports/fundamentals/AI/notes/evidence | `peers` and `news` tab types exist with no UI |
| OpenAPI | Most routes documented | Phase 5 portfolio routes undocumented; **calendar routes omitted from inventory scanner** |

---

## 5. Broken or failing

| Item | Evidence | Impact |
|---|---|---|
| Backend test suite | `migrationInventory.test.ts` fails: RLS not enabled for `dividend_events` | CI `AC-018` claim is currently false |
| OpenAPI contract | `apiContract.test.ts` fails: 11 Phase 5 portfolio routes undocumented | Contract gate broken |
| Phase 5 migration RLS | Policies created on `dividend_events`, `investment_events`, `tax_rule_versions` **without** `ENABLE ROW LEVEL SECURITY`; `alert_execution_runs` has no RLS/grants | Apply on Postgres can fail; tables unprotected if apply is forced |
| Dashboard | `/dashboard` is a placeholder (“Coming in the next phase.”) | Dead product page |
| `corporate_event` alerts | Evaluator always skips (`alertConditionEvaluator.ts` L59–64) | Rules can be stored (API/DB) but never fire |
| Calendar empty state | Instructs operators/users to call `GET /api/v1/calendar/events/ingest/:symbol` | Unauthenticated mutating GET; poor product UX |
| Settings alert delivery | Static badges; does not call notification preference APIs | UI implies configuration that is not editable |
| Calendar copy | “manage event subscriptions and reminders from Settings” | Settings has no such controls |

---

## 6. Missing

1. Structured shareholding percentages and promoter pledge (licensed feed).
2. Segment financials provider.
3. FII/DII and market breadth feeds.
4. Mutual-fund NAV provider.
5. Broker statement parsers (Zerodha/Groww/etc.).
6. Email and push delivery (`RESEND_*` parsed, never used).
7. Redis L2 cache.
8. Frontend unit/E2E tests and Next.js route middleware.
9. Admin role authorization (any authenticated user can hit `/api/v1/admin/*`).
10. Live two-user JWT RLS matrix on staging.
11. Demonstrated apply of migrations 10–16.
12. In-app password change.
13. Dashboard product surface.
14. Default-on news/EOD scheduling for a typical deployment.

---

## 7. Security and authorization snapshot

| Control | Reality |
|---|---|
| API auth | Bearer token validated against Supabase Auth |
| Frontend route protection | Client-only; no `middleware.ts` |
| DB access from API | Service role; RLS bypassed for HTTP |
| RLS | Present on most tables; Phase 5 incomplete; hardening migration apply **UNVERIFIED** |
| Admin routes | `requireAuth` only (`adminRoutes.ts`) |
| Ingest | `POST /stocks/ingest` and `POST /news/ingest` require any authenticated user |
| Public mutating/ops | `GET /stocks/ingest/status`, `GET /news/status`, `GET /calendar/events/ingest/:symbol` |
| Global alert evaluate | `POST /alerts/evaluate` runs evaluation for **all** users |
| Risk APIs | Public GET/POST evaluate |
| Helmet CSP | Allows `unsafe-inline` / `unsafe-eval` for Scalar docs |

---

## 8. Test and CI evidence (this audit)

```text
Test Files  2 failed | 43 passed (45)
Tests       2 failed | 365 passed (367)
Duration    ~95s
```

Failed:

1. `migrationInventory.test.ts` — `RLS not enabled for dividend_events`
2. `apiContract.test.ts` — undocumented Phase 5 portfolio routes

CI (`.github/workflows/ci.yml`) runs backend Vitest only. Frontend has lint/typecheck/build, no tests.

`docs/phase-2/11-acceptance-criteria-verification.md` still says AC-018 is verified / full backend Vitest green. That statement is **stale** as of this run.

---

## 9. External provider dependencies

| Integration | Env | If missing |
|---|---|---|
| Supabase | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Readiness fails; durable private writes fail |
| Angel One | `ANGEL_*` | Yahoo fallback; delayed freshness |
| Yahoo Finance | public | Market/financial 502 if Angel also fails |
| Gemini | `GEMINI_API_KEY`, `AI_RESEARCH_ENABLED` | AI features disabled or 503 |
| Google News RSS / NSE / BSE | none | Partial news/announcements |
| Resend | parsed in `env.ts` | No effect — sender not implemented |
| Licensed shareholding / FII-DII / MF NAV | none | Honest unavailable |

Live Angel/Yahoo/Gemini behavior was **not** re-verified in this audit.

---

## 10. Architectural issues (critical)

1. **Service-role API + unverified RLS apply** — JWT clients and PostgREST policies are not the enforcement path for the app; live policy parity is unproven.
2. **Dual market models** — `market_instruments` / `market_daily_observations` vs `instruments` / `market_observations` with incomplete cutover.
3. **Phase 5 schema defects** — RLS enablement missing; inventory constants omit Phase 5 tables.
4. **Authorization gaps on ops endpoints** — admin, ingest, global alert evaluate, public calendar ingest.
5. **Silent persistence degradation** — e.g. `alertRepository.listRules` returns empty on PostgREST failure; `phase5PortfolioRepository.listBrokers` falls back to process memory.
6. **Docs/ops drift** — README still describes early phases; `ALERT_SCHEDULER_*` in env examples unused; AC-018 docs stale; calendar omitted from route inventory.
7. **No frontend tests** — UI regressions are unguarded.

---

## 11. Recommended implementation sequence

1. **P0 schema/CI:** Fix Phase 5 RLS SQL; restore migration inventory and OpenAPI contract tests.
2. **P0 authz:** Admin role gate; lock ingest/evaluate/calendar ingest; stop silent empty reads on private lists.
3. **P0 apply/verify:** Staging apply of migrations 10–16; live RLS matrix.
4. **P1 product completeness:** Alert preference enforcement; `corporate_event` evaluation; calendar subscriptions UI; dashboard; preferences application.
5. **P1 data platform:** Enable/document worker defaults; news schedule; dual-model cutover plan without replacing working quote path.
6. **P2 licensed data:** Shareholding, segments, FII/DII, MF NAV, broker parsers — only with real providers.
7. **P2/P3:** Email delivery, Redis, frontend tests, docs reconciliation.

Do **not** introduce Prisma, a second quote stack, or mock market data.

---

## 12. Exact files for future modification (non-exhaustive, high-signal)

See [06-prioritized-implementation-backlog.md](./06-prioritized-implementation-backlog.md) for the full list. Highest priority:

- `supabase/migrations/20261231120000_phase5_portfolio_market_intelligence.sql`
- `backend/src/db/migrationInventory.ts`
- `backend/src/docs/openapi.ts`, `backend/src/docs/routeInventory.ts`, `docs/openapi.json`
- `backend/src/routes/adminRoutes.ts`, `stocksRoutes.ts`, `newsRoutes.ts`, `calendarRoutes.ts`, `alertsRoutes.ts`
- `backend/src/alerts/evaluators/alertConditionEvaluator.ts`
- `backend/src/alerts/services/alertEvaluationService.ts`
- `backend/src/alerts/repositories/alertRepository.ts`
- `backend/src/portfolio/repositories/phase5PortfolioRepository.ts`
- `backend/src/server.ts`, `backend/src/config/env.ts`
- `frontend/app/dashboard/page.tsx`, `frontend/app/calendar/page.tsx`, `frontend/app/settings/preferences/page.tsx`

---

## 13. Counts (from feature inventory)

See [02-feature-inventory.md](./02-feature-inventory.md) for the row-level catalog.

| Metric | Count |
|---|---:|
| Discovered features | 124 |
| TESTED | 59 |
| IMPLEMENTED (code complete, not fully test-covered or live-unverified) | 9 |
| PARTIAL | 29 |
| UI_ONLY | 2 |
| BACKEND_ONLY | 8 |
| NOT_STARTED | 9 |
| BLOCKED | 8 |
| Broken (subset of PARTIAL/UI_ONLY plus failing gates) | 8 |
| PRODUCTION_VERIFIED | 0 |
| Features with no backend automated test | 32 |
| Features dependent on external providers | 38 |
