# EquityLensAI — P0 Baseline Report

**Original assessment date:** 2026-12-24  
**Part 1 re-check:** 2026-12-25  
**Branch:** `phase_2_part-1_stabilization`  
**Original scope:** Repository discovery and pre-fix verification on 2026-12-24. No application code had been changed before that assessment.  
**Method:** Inspected source, configuration, migrations, tests, and live PostgREST table presence. Documentation was treated as secondary evidence.

---

## Part 1 re-check — current checkout

This re-check was performed against the current working tree and the committed `HEAD` implementation. At the start of Part 1, the worktree already contained numerous modified application files and untracked P0 documents. Those changes pre-date this pass; no application source was changed during Part 1. The original baseline results below describe the earlier, pre-remediation state and must not be confused with the current working-tree results.

### Executed checks

Commands were run from the application root (`EquityLensAI/`):

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | **PASS**, exit 0 |
| Typecheck | `npm run typecheck` | **PASS**, exit 0 |
| Full workspace tests | `npm test` | **PASS**, 34 files / 291 tests, 177.38s |
| Production builds | `npm run build` | **PASS** — shared, backend, and frontend; Next.js generated 28 static pages |

The completed test run includes `env.test.ts` (12), `health.test.ts` (7), `persistence.test.ts` (6), `fxCurrency.test.ts` (8), `phase8News.test.ts` (24), `docs.test.ts` (5), `authLifecycle.test.ts` (4), and `securityCrossUser.test.ts` (4). The test suite exercises mocked/test-memory paths; it does not prove live database, identity-provider, FX-provider, migration, RLS-JWT, or restore behavior.

The first attempted combined baseline command had an incorrect PowerShell argument expansion and did not execute the checks. It was replaced with the four direct commands above; only their completed results are counted here.

### INF-001 through INF-010: root cause, current evidence, and prerequisites

“Original root cause” is verified against committed `HEAD`; “current evidence” describes the pre-existing worktree changes and checks executed in this Part 1. `BLOCKED` means required external evidence or infrastructure is absent, not that an exploit or runtime failure was demonstrated.

| ID | Original root cause / confirmed gap | Exact implementation and test paths | Current evidence and remaining prerequisite |
|---|---|---|---|
| **INF-001** | Committed `backend/src/config/env.ts` used `z.string().default('http://localhost:3000')`, accepting malformed origins and allowing the production localhost default. | `backend/src/config/env.ts`, `backend/src/server.ts`, `backend/src/app.ts`; `backend/tests/env.test.ts`; deployment consumers `render.yaml`, `docker-compose.yml`. | Current config validates origins/protocols, requires production configuration, and normalizes Render hostnames. `env.test.ts` passes 12/12 in the full run. Production deployment values still need validation in their actual hosting environment. |
| **INF-002** | Committed `backend/src/services/healthService.ts` treated database failures as `degraded`; readiness was based on absence of `error`, so DB loss could still return HTTP 200. | `backend/src/services/healthService.ts`, `backend/src/controllers/healthController.ts`, `backend/src/db/client.ts`; `backend/tests/health.test.ts`; probes `Dockerfile.backend`, `docker-compose.yml`, `render.yaml`. | Current code returns not-ready and HTTP 503 on DB ping failure/timeout; health tests pass 7/7, including mocked outage and timeout. A live DB shutdown/readiness probe was not performed. |
| **INF-003** | Committed PostgREST/repository code caught DB errors and used in-memory stores, allowing private writes to appear successful without durable persistence. | `backend/src/db/userRepository.ts`, `backend/src/db/postgrest.ts`, `backend/src/db/persistence.ts`, `backend/src/alerts/repositories/alertRepository.ts`, `backend/src/compare/repositories/savedComparisonRepository.ts`, `backend/src/market/observations/observationRepository.ts`, `backend/src/news/repositories/newsRepository.ts`, `backend/src/notifications/repositories/notificationRepository.ts`, `backend/src/portfolio/repositories/portfolioRepository.ts`, `backend/src/research/repositories/researchNoteRepository.ts`, `backend/src/research/repositories/researchProjectRepository.ts`, `backend/src/research/repositories/researchReportRepository.ts`, `backend/src/screener/repositories/savedScreenRepository.ts`, `backend/src/screener/repositories/screenerRunRepository.ts`; `backend/tests/persistence.test.ts`. | Current private repositories gate memory use on test mode and surface durable write failures. Persistence tests pass 6/6 (portfolio, watchlist, news, test-memory cases); a live Postgres write/read round trip and exhaustive failure tests for every repository are absent. Instrument-universe cache fallback remains a separate non-private-data path in `backend/src/market/instruments/repository.ts`. |
| **INF-004** | Committed FX conversion used a hardcoded USD/INR estimate of `84.0` and missing-rate `1.0` defaults, which could fabricate converted portfolio values. | `backend/src/portfolio/services/currencyService.ts`, `backend/src/portfolio/services/portfolioAccountingService.ts`, `backend/src/portfolio/services/portfolioValuationService.ts`, `backend/src/portfolio/services/portfolioPerformanceService.ts`; UI `frontend/components/portfolio/HoldingsTable.tsx`, `frontend/components/portfolio/PortfolioSummaryCard.tsx`; `backend/tests/fxCurrency.test.ts`. | Current code preserves identity conversion only for matching currencies and represents missing/unusable conversion as unavailable. FX tests pass 8/8. Provider behavior is mocked; live rate freshness and authenticated portfolio rendering were not exercised. |
| **INF-005** | This is a migration verification gap, not a confirmed SQL defect: nine migrations exist, no down-migrations were found, and no clean apply/upgrade/rollback was demonstrated. | `supabase/migrations/20261020213000_financial_screener.sql`, `supabase/migrations/20261021200000_auth_watchlists_preferences.sql`, `supabase/migrations/20261022200000_market_news_announcements.sql`, `supabase/migrations/20261023200000_alerts_notifications.sql`, `supabase/migrations/20261024200000_portfolio_tracking.sql`, `supabase/migrations/20261025200000_advanced_screener_saved_strategies.sql`, `supabase/migrations/20261026200000_saved_comparisons.sql`, `supabase/migrations/20261027200000_research_workbench_reports.sql`, `supabase/migrations/20261028200000_canonical_instruments_and_history.sql`; inventory `docs/audit/P0_MIGRATION_REPORT.md`. | Source review finds nine ordered migration files. Docker and `psql` executables are unavailable in this environment; no isolated database was used. Requires a disposable PostgreSQL/Supabase target and a defined rollback/recovery method. |
| **INF-006** | Backend database requests use the Supabase service-role key, which bypasses RLS; isolation therefore depends on repository user filters. Live RLS behavior was not demonstrated. | Policies: `supabase/migrations/20261021200000_auth_watchlists_preferences.sql`, `supabase/migrations/20261023200000_alerts_notifications.sql`, `supabase/migrations/20261024200000_portfolio_tracking.sql`, `supabase/migrations/20261025200000_advanced_screener_saved_strategies.sql`, `supabase/migrations/20261026200000_saved_comparisons.sql`, `supabase/migrations/20261027200000_research_workbench_reports.sql`; auth boundary `backend/src/middleware/requireAuth.ts`; representative repository `backend/src/db/userRepository.ts`; `backend/tests/securityCrossUser.test.ts`. | Cross-user tests pass 4/4 in the test-memory environment; no live User A/User B JWT test was run. `watchlist_items` has SELECT/INSERT/DELETE policies but no UPDATE policy, so direct authenticated table updates are denied; API use is via service role. Requires an applied schema, two real test users/JWTs, and explicit direct-PostgREST plus API isolation tests. No live cross-user leak was established in this pass. |
| **INF-007** | The committed news test path used provider/network and configured-persistence behavior, making CI dependent on external services and shared state. | `backend/tests/phase8News.test.ts`, `backend/src/news/jobs/ingestionJob.ts`, `backend/src/news/providers/googleNewsProvider.ts`, `backend/src/news/providers/nseAnnouncementsProvider.ts`, `backend/src/news/providers/bseAnnouncementsProvider.ts`, `backend/src/news/repositories/newsRepository.ts`, `backend/src/db/persistence.ts`. | Current news tests set test environment, stub `fetch`, and use test-memory persistence. `phase8News.test.ts` passes 24/24 in the full run. This is one current execution; do not treat the prior report’s repeated runs as newly re-executed here. |
| **INF-008** | Committed OpenAPI/narrative docs lagged actual Express routes and used mismatched methods/parameters. | Canonical spec `backend/src/docs/openapi.ts`; static copy `docs/openapi.json`; narrative `docs/api.md`; route registry `backend/src/routes/index.ts`; `backend/tests/docs.test.ts`. | Current built spec and static JSON both contain 108 paths with no path or method omissions between those two copies; `docs.test.ts` passes 5/5. The automated test asserts selected routes rather than exhaustive route-to-spec parity, so that broader check remains open. |
| **INF-009** | Committed auth implementation swallowed logout network failures and had no reset-password completion route, despite a reset API. | `backend/src/services/authService.ts`, `backend/src/routes/authRoutes.ts`, `frontend/app/login/page.tsx`, `frontend/app/reset-password/page.tsx`; `backend/tests/authLifecycle.test.ts`. | Current code surfaces logout/recovery provider failures and the reset page exists. Lifecycle tests pass 4/4 in test mode. The logout test removes the token on its follow-up request; it does not prove Supabase revoked that token. Live reset-link expiry/single-use and logout revocation remain unverified. |
| **INF-010** | No completed backup restoration was evidenced. A written snapshot/PITR runbook is not a restore drill. | `docs/backup-and-recovery.md`; operational follow-up `docs/audit/P0_MIGRATION_REPORT.md`. | No backup was restored in Part 1. Docker/`psql` were unavailable and no isolated restore target/backup artifact was provided. Requires a known backup and isolated destination with permission to restore and validate application data. |

### Dependency-aware recommended execution order

1. **INF-001** — finalize strict environment validation and verify deployment-specific values.
2. **INF-002** — establish authoritative readiness behavior after configuration validation.
3. **INF-003** — enforce durable-write failures across private-data repositories.
4. **INF-004** — keep unavailable/stale FX explicit through valuation and UI.
5. **INF-007** — make provider/persistence tests deterministic before relying on them as regression evidence.
6. **INF-009** — verify auth lifecycle behavior; this may change auth contracts used by later docs.
7. **INF-008** — reconcile documentation after routes/contracts stabilize; add exhaustive route parity coverage.
8. **INF-010** — prove backup restoration to an isolated target before operational database changes.
9. **INF-005** — apply migrations to clean and upgrade-path disposable databases; record rollback/recovery evidence.
10. **INF-006** — test direct RLS and API isolation using two independent live JWTs against the validated schema.

INF-005, INF-006, and INF-010 depend on external database/credential/restore infrastructure and cannot be closed by source inspection or unit tests alone. INF-006 specifically follows INF-005 so the JWT tests exercise the schema that passed migration validation.

---

## 1. Repository structure

The application root for this workspace is `EquityLensAI/` (npm workspaces). Git root is the parent repository.

```text
EquityLensAI/
├── frontend/                 Next.js 15 App Router UI
├── backend/                  Express API (`/api/v1`)
├── packages/shared/          Shared TypeScript contracts
├── supabase/migrations/      SQL migrations (no Prisma client in the app)
├── docs/                     Architecture, ops, and historical phase reports
├── .github/workflows/ci.yml  Lint, typecheck, backend tests, builds
├── docker-compose.yml
├── Dockerfile.backend
├── Dockerfile.frontend
├── render.yaml
└── package.json
```

Prisma is **not** part of the current application dependency stack. `backend/package.json` has no `@prisma/client`. A leftover `_prisma_migrations` table exists on the live database (1 row), and `listings` returned HTTP 404 during the live probe.

Node engine declared: `>=22`. Local assessment runtime: Node `v24.11.1`, npm `11.6.2`.

---

## 2. Architecture overview

### Frontend

- Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, TanStack Query, Zod.
- Environment access is centralized in `frontend/lib/env.ts`.
- HTTP access is centralized in `frontend/services/api/client.ts`.
- Auth session is client-side (`localStorage` token + `AuthProvider`). There is **no** Next.js `middleware.ts`. Protected pages gate in the page component after hydration.
- Production build generated 27 static pages and 30 App Router routes including dynamic routes and `icon.svg`.

### Backend

- Express 4, TypeScript ESM, Zod validation, Pino, Helmet, CORS, HPP, compression.
- Layering: routes → controllers → services → repositories / providers.
- OpenAPI is generated from `backend/src/docs/openapi.ts` and served at `/openapi.json` and `/docs`.
- Process entry: `backend/src/server.ts`. Tests import `createApp()` without listening.

### Database

- Canonical store: **Supabase PostgreSQL** via PostgREST.
- Access uses `SUPABASE_SERVICE_ROLE_KEY` on the backend. Service-role requests **bypass RLS**. Application-layer `user_id` filters are therefore the primary isolation control for API traffic.
- SQL migrations live in `supabase/migrations/` (nine files, chronological IDs `20261020213000` … `20261028200000`).
- `backend/src/db/client.ts` is still a boundary stub: `connect()` marks status `ready` when credentials exist and does not open a real pool.

### Cache / Redis

- Redis is **not installed** and **not declared** as a dependency.
- Caching is process-local `MemoryCache` / `CacheManager`. `CacheManager` reports `redisOperational: false` and contains a stub for future Redis.
- Documentation that describes a two-tier Redis cache is ahead of the code.

### Authentication and authorization

- Identity provider: Supabase Auth (`/auth/v1/*`).
- Backend `requireAuth` verifies Bearer tokens against Supabase `/auth/v1/user`.
- Test-only bypasses exist when `NODE_ENV === 'test'`: `x-test-user-id` and `mock-token-*`.
- Frontend route protection is client-side only. Backend `requireAuth` is the actual API authorization layer for private resources.
- Password recovery: frontend has `/forgot-password` only. There is **no** `/reset-password` page. `resetPassword()` exists in the API client but is unused by any route.

### External integrations

| Integration | Role |
|---|---|
| Angel One SmartAPI | Primary NSE quotes/history when configured |
| Yahoo Finance (`yahoo-finance2`) | Fallback quotes/history, US data, FX (`USDINR=X`) |
| Google News RSS | Market/company news |
| NSE / BSE announcement endpoints | Corporate disclosures |
| Google Gemini | Optional evidence-bounded AI research/screener/compare |
| Resend | Optional alert email (`RESEND_*` in env files; not in backend Zod schema) |
| Supabase Auth + PostgREST | Users, private records, market/news persistence |

### Financial pipelines

- Instrument search/quotes/history: `backend/src/market`.
- Statements, ratios, health score: `backend/src/financial`.
- Screener: `backend/src/ai/screener` + `financial_screener_*` tables.
- Portfolio accounting/valuation: `backend/src/portfolio`.
- FX: `backend/src/portfolio/services/currencyService.ts` only. USD/INR via Yahoo. Identity conversion (`from === to`) uses `1.0`, which is valid.

### Persistence abstractions

Repositories exist for users/watchlists/favorites, portfolios, alerts, notifications, news, observations, saved screens/runs, saved comparisons, and research artifacts. Most follow the same pattern:

1. Attempt PostgREST.
2. On missing config or failure, return `{ ok: false }` after logging.
3. Fall back to process memory.
4. Writes typically update memory first, then fire-and-forget PostgREST, then return the in-memory object as success.

The screener metrics repository (`screenerRepository.ts`) is the notable exception: it throws `SCREENER_DATA_UNAVAILABLE` instead of silently falling back.

### API surface

Versioned routes are registered in `backend/src/routes/index.ts`. Unauthenticated operational endpoints include health, metrics, market data, news ingest, and instrument ingest.

### Tests

- Backend: Vitest, 31 files, `fileParallelism: false`. Mix of unit, route, and live-provider tests.
- Frontend: **no test script and no test files**.
- No Playwright/Cypress E2E suite in the repository.
- CI (`.github/workflows/ci.yml`) runs backend tests with dummy Supabase values; it does not run frontend tests (none exist).

### Deployment, logging, health, backup

- Docker Compose, Render blueprint, GitHub Actions.
- Logging: Pino with request IDs.
- Health: `GET /api/v1/health` (liveness), `/health/ready`, `/health/dependencies`, `/metrics`.
- Render/Compose health checks currently use **liveness** (`/api/v1/health`), not readiness.
- Backup docs describe Supabase daily snapshots and PITR. No local `psql`, Docker, or global `supabase` CLI was available during this assessment (`npx supabase` 3.8.0 is present). Backup/restore was **not** executed as part of baseline.

---

## 3. Historical baseline command results (2026-12-24)

All commands were executed from the application root on 2026-12-24. Logs: `docs/audit/baseline-logs/`.

| Check | Command | Result |
|---|---|---|
| Backend tests | `npm run test -w @equitylensai/backend` | **FAIL** — 259 passed, **1 failed**, 31 files. Duration ~79s |
| Root tests | `npm run test` | **FAIL** — same backend failure (frontend/shared have no test script) |
| Frontend tests | `npm run test -w @equitylensai/frontend --if-present` | **NOT RUN** — no frontend test script; command exited 0 without executing tests |
| Integration tests | Backend Vitest includes route/integration-style tests | Same suite as backend tests; 1 failure |
| Lint | `npm run lint` | **PASS** |
| Typecheck | `npm run typecheck` | **PASS** |
| Shared build | `npm run build -w @equitylensai/shared` | **PASS** |
| Backend production build | `npm run build -w @equitylensai/backend` | **PASS** |
| Frontend production build | `npm run build -w @equitylensai/frontend` | **PASS** — 27/27 static pages |

### Confirmed test failure

```text
FAIL tests/env.test.ts > environment validation > rejects an invalid frontend origin
AssertionError: expected true to be false
tests/env.test.ts:25
```

`FRONTEND_URL: 'not-a-url'` is accepted by `envSchema` because the field is `z.string().default('http://localhost:3000')` with no URL/protocol validation.

### News tests (INF-007 observation)

`tests/phase8News.test.ts` **passed 22/22** on two consecutive baseline runs (15.0s and 11.5s). Several cases took ~1s each, and `POST /api/v1/news/ingest` took 3–4s. The suite:

- Does not call `loadEnv()` / isolate Supabase.
- Hits live news providers on ingest and status paths.
- Writes news rows to the configured database when credentials are present (`newsRepository.saveNewsItems` does not skip persistence in `NODE_ENV=test`).
- Reads news **only** from process memory (`getNews` never queries PostgREST).

Pass on this machine is not evidence of determinism.

---

## 4. Live database probe (non-destructive)

Credentials were present in local `backend/.env`. Table existence and counts were queried with PostgREST `Prefer: count=exact`. No secrets are recorded here.

| Table | HTTP | Count |
|---|---|---|
| `financial_screener_metrics` | 206 | 858 |
| `financial_screener_coverage` | 206 | 1 |
| `user_profiles` | 206 | 8 |
| `user_preferences` | 206 | 1 |
| `watchlists` | 206 | 1 |
| `watchlist_items` | 206 | 1 |
| `user_favorites` | 200 | 0 |
| `news_items` | 206 | 546 |
| `company_news_associations` | 206 | 150 |
| `corporate_announcements` | 206 | 697 |
| `news_ingestion_runs` | 200 | 0 |
| `alert_rules` / `alert_events` / `notifications` / deliveries / alert prefs | 200 | 0 |
| `portfolios` | 206 | 1 |
| `portfolio_transactions` / `portfolio_snapshots` | 200 | 0 |
| `saved_screens` / `screener_runs` / `saved_comparisons` | 200 | 0 |
| `research_projects` | 206 | 79 |
| `research_reports` | 206 | 66 |
| `research_report_versions` | 206 | 1 |
| `research_notes` | 200 | 0 |
| `market_instruments` | 206 | 2802 |
| `market_daily_observations` | 206 | 3038 |
| `calculation_versions` | 206 | 1 |
| `_prisma_migrations` | 206 | 1 |
| `companies` | 200 | 0 |
| `exchanges` | 206 | 1 |
| `listings` | **404** | table not exposed / missing |

Historical `docs/database-inventory.md` is stale: it recorded research tables as pending and lower news/profile counts. Live research and canonical instrument tables are present now. `listings` 404 is schema drift versus older inventory.

Migration apply/rollback against a clean staging database was **not** executed in baseline (no local Postgres/Docker). INF-005 remains open.

---

## 5. Confirmed defects mapped to P0 items

### INF-001 — FRONTEND_URL validation (Critical)

**Evidence:** `backend/src/config/env.ts` lines 52; failing `tests/env.test.ts`.

- Not validated as a URL.
- Empty/whitespace values fall through to default `http://localhost:3000`.
- No protocol allow-list (`javascript:`, `file:`, `ftp:` would currently pass as strings).
- Production can start with the localhost default.
- CORS splits `FRONTEND_URL` on commas and also allows any `*.onrender.com` / `*.vercel.app` origin (`backend/src/app.ts`).
- Render blueprint sets `FRONTEND_URL` from the frontend service `host` property, which is typically a hostname without scheme. Validation changes must preserve currently working deployments or document a required config correction.
- Local `.env` currently uses `FRONTEND_URL=http://localhost:3000` and `NODE_ENV=development`.

### INF-002 — Readiness checks (Critical)

**Evidence:** `backend/src/services/healthService.ts`.

- Default database check message is `'In-memory multi-tenant store active'` with status `ok`.
- If Supabase is configured, ping uses 3s timeout, but failure is **`degraded`**, not `error`.
- `ready` is `!anyError`. Degraded still returns HTTP 200 from `/health/ready`.
- Database outage therefore does **not** mark the process not-ready.
- Dependencies endpoint reports database `operational` solely because `SUPABASE_URL` is set, without a live ping.
- Cache/memory/workers are treated as readiness inputs; optional market/AI providers should not fail readiness, but mandatory DB must.

### INF-003 — Repository fallbacks (Critical)

**Evidence:** `userRepository.ts`, `portfolioRepository.ts`, `alertRepository.ts`, `notificationRepository.ts`, `newsRepository.ts`, and sibling repositories.

Confirmed patterns:

- Catch-and-ignore PostgREST errors, then memory fallback.
- Writes update memory, ignore failed `supabaseRest` results, return the object as success.
- `supabaseRest` returns `{ ok: false }` instead of throwing.
- In-memory stores are used whenever `NODE_ENV !== 'test'` **and** the database call fails, not only in tests.
- News reads never consult PostgreSQL; news writes attempt PostgreSQL but still succeed from memory.
- Cache is in-memory only; Redis is not a durable substitute today, but documentation claims otherwise.
- Logout network errors are swallowed (`authService.logout`).
- Screener metrics path is stricter and should be the model for durable reads.

Acceptance gap: a private-data write can appear successful without confirmed persistence.

### INF-004 — Unsafe FX fallback (Critical)

**Evidence:**

- `currencyService.ts` returns `fallbackUsdInr = 84.0` with `source: 'fallback_estimate'` when Yahoo fails and no cache exists.
- Comment claims “Never fabricates unverified rates” while doing so.
- No explicit `VERIFIED | STALE | UNAVAILABLE | INVALID` status.
- Freshness is a boolean `isStale` plus a 5-minute cache; expired cache can still be returned as stale, which is better than 84.0, but callers ignore status.
- `portfolioValuationService.ts` stores only `rateObs.rate` and on catch sets **`1.0`**.
- `portfolioAccountingService.ts` uses `ratesMap.get(...) ?? 1.0`, converting missing FX into an identity rate.
- Original-currency amounts are not preserved on converted holdings (`currency: baseCurrency`).
- Frontend portfolio UI formats converted values with `$`/`₹` and has no FX-unavailable state.

Identity conversion when `from === to` remains valid and must be preserved.

### INF-005 — SQL migrations (High)

- Nine SQL files, chronological names, `IF NOT EXISTS` / `DROP POLICY IF EXISTS` style.
- No down-migrations.
- Prisma schema is absent; inventory mentions legacy Prisma tables.
- Live probe shows application tables present, plus leftover `_prisma_migrations`, `companies`, `exchanges`, and missing `listings`.
- Clean-database apply and upgrade-path verification against isolated staging were **not** performed in baseline (no local Postgres/Docker).
- Destructive review still required before any migration edits. No migration files were changed during assessment.

### INF-006 — RLS and cross-user isolation (High)

Repository migrations enable RLS on private tables and define owner policies, generally `auth.uid() = user_id` (uuid tables) or `auth.uid()::text = user_id` (research text `user_id`).

Risks:

- Backend uses the **service role**, so RLS does not constrain API queries. Isolation depends on every repository filter including `user_id=eq.<auth user id>`. Spot checks show this pattern on watchlists, portfolios, alerts, notifications, saved screens, comparisons, and research.
- `user_profiles` RLS compares `auth.uid() = auth_user_id`, while other tables use `user_id`. Controllers pass `req.user.id` (auth user id). This must be verified against stored `user_id` values.
- Cross-user API tests exist (`securityCrossUser.test.ts`, phase 6/9/10/13) but run mainly against memory stores.
- Live RLS with anon/authenticated JWTs was **not** executed in baseline.
- Frontend hiding nav links is not authorization.

### INF-007 — Flaky news tests (Medium)

Root causes identified even though this run passed:

- Live Google News / NSE / BSE calls.
- Live Supabase writes from tests.
- No provider mocks at the ingest boundary.
- Timing/network variance (ingest 3–4s).
- Shared live database state.
- `getNews` memory-only reads hide persistence failures.

Do not skip or weaken assertions; isolate fixtures and mock providers.

### INF-008 — API documentation (High)

OpenAPI in `backend/src/docs/openapi.ts` is incomplete versus `routes/index.ts`.

Missing or mismatched examples (non-exhaustive, confirmed by source comparison):

- Missing: `/api/v1/health/ready`, `/health/dependencies`, `/metrics`, `/auth/session`.
- Missing entire groups: portfolios, alerts, notifications, research.
- Documented `DELETE /api/v1/auth/account` vs actual `DELETE /api/v1/users/me`.
- Documented `PUT /api/v1/users/me/profile` vs actual `PATCH /api/v1/users/me`.
- Watchlist item delete documented as `{itemId}` UUID; actual path is `{symbol}` plus `exchange` query.
- Compare saved detail/update/delete/duplicate paths missing after `/compare/saved`.
- News detail `/api/v1/news/{newsId}` and summarize routes missing.
- Unauthenticated ingest endpoints are under-documented for authz.

`docs/api.md` still describes health as the primary documented endpoint and does not catalog the full surface.

### INF-009 — Authentication lifecycle (High)

Confirmed from source (full live session tests pending):

- Session verification is server-side for protected APIs.
- Logout is best-effort; failures ignored; no local denylist.
- Password reset API requires a recovery Bearer token, but the UI never completes the email-link → new-password flow.
- `requireAuth` maps provider timeouts to 401, which can look like an expired session.
- Test bypass headers must remain impossible outside `NODE_ENV=test`.
- Frontend protected pages render a sign-in prompt rather than a server redirect; unauthenticated HTML can still be requested.
- `/research` and `/compare/saved` have weaker client gating than portfolio/watchlist pages.

### INF-010 — Backup and recovery (High / blocked pending restore)

- Documented mechanism: Supabase snapshots + PITR (`docs/backup-and-recovery.md`).
- No evidence in-repo of a completed restore drill.
- Local Docker/`psql` unavailable. `npx supabase` exists.
- Baseline did **not** create or restore a backup. A backup file, if later produced, is not acceptance.

---

## 6. Security concerns

| ID | Severity | Finding |
|---|---|---|
| SEC-01 | Critical | Private writes can succeed in memory after DB failure |
| SEC-02 | Critical | Service role bypasses RLS; any missed `user_id` filter is a cross-tenant leak |
| SEC-03 | High | Unauthenticated `POST /api/v1/news/ingest` and `POST /api/v1/stocks/ingest` |
| SEC-04 | High | CORS allow-list includes all `*.onrender.com` and `*.vercel.app` plus optional `*` |
| SEC-05 | High | `FRONTEND_URL` not validated; production default localhost |
| SEC-06 | High | JWT/session stored in `localStorage` (XSS token theft risk) |
| SEC-07 | Medium | Readiness/health can report OK while DB is down |
| SEC-08 | Medium | `/api/v1/metrics` and cache-stats unauthenticated |
| SEC-09 | Medium | Test auth bypass must stay impossible in production (currently gated on `NODE_ENV`) |
| SEC-10 | Medium | Password reset UX incomplete; recovery token handling unverified end-to-end |
| SEC-11 | Low | Helmet CSP allows `'unsafe-inline'` / `'unsafe-eval'` for Scalar docs |

No production secrets were modified. `.env` files remain gitignored.

---

## 7. Database concerns

- Dual persistence: memory + Postgres, with silent fallback.
- News reads ignore Postgres entirely.
- Service-role access pattern.
- `user_id` type inconsistency (uuid vs text) across phases.
- Legacy `_prisma_migrations` / `companies` / missing `listings`.
- `dbClient.connect()` does not verify connectivity.
- Migrations have no automated rollback scripts.
- Tests with local `.env` can write to the configured Supabase project (`news_items` 546 vs historical 195).

---

## 8. Broken or incomplete workflows

| Workflow | Observation |
|---|---|
| Password reset completion | No frontend reset page; email link cannot finish in-app |
| Dashboard | Placeholder: “Coming in the next phase.” |
| FX conversion | Fabricated 84.0 / 1.0 paths |
| Persistence during DB outage | UI/API can report success from memory |
| Readiness for orchestrators | DB outage can still look ready |
| News durability | Process restart loses memory news even if DB insert failed or succeeded unread |
| Frontend automated tests | None |
| E2E smoke | None in repo |
| Research unauthenticated UX | Page loads; create actions are not uniformly gated |

Public market/news/screener pages exist and production-build. Functional click-through of every button is Part 5 and was not claimed as verified in this baseline.

---

## 9. Risk classification

| Risk | Class | Rationale |
|---|---|---|
| Silent write success / memory fallback | P0 Critical | Data loss and false durability |
| Fabricated FX in portfolio valuation | P0 Critical | Authoritative financial figures can be wrong |
| Readiness false positive | P0 Critical | Traffic can be sent to an instance that cannot persist |
| FRONTEND_URL / CORS misconfig | P0 High | Startup/CORS integrity |
| RLS bypass via service role + missing filter | P0 High | Cross-user data exposure |
| Unauthenticated ingest | P0 High | Abuse / data pollution |
| Incomplete password reset | P0 High | Account recovery broken |
| OpenAPI drift | P1 | Operator/client contract errors |
| Flaky/live news tests | P1 | Unreliable CI signal |
| Backup restore unproven | P0 High | Recovery not demonstrated |
| Placeholder dashboard | P2 | Incomplete UX, not a data-integrity defect |
| Redis docs vs memory cache | P2 | Operational confusion |

---

## 10. Original recommended remediation order (2026-12-24; superseded by Part 1 re-check above)

1. **INF-001** — URL validation; keep valid local `http://localhost:3000` and document production HTTPS / Render host handling.
2. **INF-002** — Liveness vs readiness; DB failure → 503; timeouts; no secrets in payloads.
3. **INF-003** — Fail writes when durable persistence fails; memory stores only in explicit test isolation.
4. **INF-004** — Remove 84.0 and missing-rate `1.0`; propagate FX status through valuation and UI.
5. **INF-007** — Deterministic news tests with mocks; stop writing test fixtures to shared DB.
6. **INF-009 / INF-006** — Auth lifecycle + cross-user tests; add reset-password completion if it is an existing intended flow (backend already exposes the API).
7. **INF-005** — Apply migrations to isolated staging if credentials/tools allow; otherwise document blocker.
8. **INF-008** — Align OpenAPI with actual routes.
9. **INF-010** — Real backup and isolated restore, or document exact blocker.
10. **Part 5** — Route-by-route frontend audit and targeted fixes only.

Do not rebuild architecture. Do not introduce dummy financial data. Do not treat passing builds as production readiness.

---

## 11. Original baseline conclusion (2026-12-24; superseded for the current checkout)

This conclusion applies only to the pre-remediation 2026-12-24 baseline and is not a statement about the current worktree. The current Part 1 command results, implementation evidence, and remaining blockers are recorded in “Part 1 re-check — current checkout” above.

**Pre-fix recommendation:** `NOT READY FOR PRODUCTION`.

Historical next step: implement INF-001 through INF-004 against that pre-fix baseline, then continue database/security, tests/docs, and frontend audit with evidence recorded in the remaining P0 documents.
