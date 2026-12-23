# EquityLensAI — Project Implementation Report

**Review date:** 2026-12-23  
**Review scope:** Repository source, project documentation, frontend routes, backend modules, database migrations, and local validation commands  
**Product:** Equity research and market-intelligence application; not a brokerage or trade-execution system

## 1. Executive summary

EquityLensAI is a TypeScript monorepo for researching NSE/BSE-listed equities. It combines a Next.js web application, a versioned Express API, Supabase/PostgreSQL persistence, market/news providers, deterministic financial calculations, and optional Gemini-assisted interpretation. The product surface extends well beyond the early-phase description in the root README: it includes authentication, market and company research, natural-language and deterministic screeners, comparison, watchlists, alerts, portfolio accounting, saved reports, and operational endpoints.

The implementation has substantial domain logic and a meaningful automated backend suite. In this review snapshot:

| Validation | Result |
|---|---|
| Workspace lint (`npm run lint`) | Passed |
| Workspace TypeScript checks (`npm run typecheck`) | Passed |
| Workspace production build (`npm run build`) | Passed; Next.js generated 27 pages and reported 30 App Router routes including dynamic routes and the icon |
| Backend tests (`npm test`) | **258 passed, 2 failed, across 31 test files** |
| Isolated Phase 8 news tests | Passed (22/22) on rerun |
| Environment validation test | **1 of 3 failed**; the schema accepts a malformed `FRONTEND_URL` despite the test expecting rejection |
| Human stakeholder UAT | Project UAT documentation still records sign-off as pending |

This is not a production sign-off. Build and static checks passing are positive, but the test failure, financial FX fallback, readiness semantics, uncertain persistence behavior during database outages, and contradictory operational documentation should be addressed or explicitly accepted before broad public use.

## 2. Product purpose and users

The application is intended to help analysts and investors:

- Discover listed companies and inspect market, company, historical-price, and financial information.
- Interpret financial ratios and health scores produced by deterministic backend calculations.
- Screen an indexed NSE/BSE universe using explicit filters or natural-language filter interpretation.
- Compare companies and benchmarks using reported metrics and historical performance.
- Organize stocks with private favorites and watchlists; receive rule-based alerts and in-app notifications.
- Record transactions and review portfolio holdings, cash, valuation, returns, allocation, and benchmarks.
- Organize research projects, notes, templates, evidence, and generated reports.

The product should be presented as informational research software. It does not submit trades or replace professional advice. Data availability and freshness depend on the instrument universe, provider access, ingestion, market hours, and configured services.

## 3. Technology and architecture

### Stack

- **Frontend:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, TanStack Query, Zod.
- **Backend:** Node.js 20+, Express 4, TypeScript/ESM, Zod validation, Pino logging.
- **Shared contracts:** `@equitylensai/shared` workspace package.
- **Database:** Supabase PostgreSQL accessed through PostgREST wrappers and SQL migrations; Prisma is not in the current dependency stack.
- **AI:** Google `@google/genai` SDK on the backend; AI features depend on server-side credentials and configuration.
- **Market and news integrations:** Angel One SmartAPI, Yahoo Finance, Google News RSS, and NSE/BSE disclosure sources, depending on feature/provider configuration.
- **Deployment assets:** Dockerfiles, Docker Compose, Render configuration, deployment runbooks, and a GitHub Actions workflow are present.

### Request/data flow

```text
Browser / Next.js pages
  -> frontend API client and auth/session state
  -> Express app and global middleware
  -> /api/v1 route modules
  -> controllers and domain services
  -> Supabase/PostgreSQL, bounded process memory, or external provider
  -> normalized data and standard API envelope
```

The backend centralizes request IDs, logging, CORS, security headers, compression, input sanitization, rate limits, validation, and error handling. Domain modules exist for market, financial, AI, news, alerts, portfolios, comparison, research, and screening. Redis is not currently configured: cache behavior is process-local memory, despite some documentation calling the cache manager “two-tier.”

## 4. Implemented user-facing application areas

The frontend contains these route groups (dynamic routes are shown in brackets):

| Area | Pages and primary purpose |
|---|---|
| Entry and access | `/`, `/login`, `/register`, `/forgot-password` |
| Overview and discovery | `/dashboard`, `/market`, `/stocks`, `/stocks/[exchange]/[symbol]` |
| Personal lists | `/favorites`, `/watchlists`, `/watchlists/[watchlistId]` |
| News and disclosures | `/news`, `/announcements`, `/announcements/[id]` |
| Screening | `/screener`, `/screener/saved` |
| Company comparison | `/compare`, `/compare/saved` |
| Alerts | `/alerts`, `/notifications` |
| Portfolio | `/portfolio`, `/portfolio/[portfolioId]` |
| Research workbench | `/research`, `/research/templates`, `/research/[researchId]`, `/research/[researchId]/reports/[reportId]` |
| Account settings | `/settings/profile`, `/settings/preferences`, `/settings/security` |

## 5. End-to-end flows implemented

### A. Account onboarding and private workspace

1. A user registers or signs in through backend auth endpoints.
2. The frontend auth provider/session handling supplies a token to the API client.
3. Protected routes and services identify the authenticated user.
4. The user updates profile/preferences and creates favorites, watchlists, and other private resources.
5. Backend ownership checks and database policies are intended to prevent cross-user reads and writes.
6. Users can sign out, request password recovery, and access account/security settings.

### B. Equity discovery and company research

1. Search resolves an instrument against the supported security master.
2. The canonical stock page loads quote, company profile, history/performance, statements and metrics, valuation/health, news, and announcements as available.
3. Quote/history results are normalized and should include provider/source and freshness metadata.
4. Users can add the instrument to favorites/watchlists, create alerts, compare it, or use it in a portfolio/research project.

### C. Market news and corporate disclosures

1. Background/manual ingestion retrieves news and exchange disclosures.
2. Normalizers and company matching associate items with instruments; hashes support deduplication.
3. Public market/company feeds provide paginated stories and filings; details may include original links/attachments.
4. Optional Gemini summaries are bounded by supplied evidence.
5. Authenticated users can retrieve watchlist-related news.

### D. Financial and natural-language screening

1. Users select a template or describe a desired screen in natural language.
2. Gemini may translate the request into a constrained filter representation; it does not produce the company result set.
3. The backend validates metric names, operators, units, periods, limits, and filters against allowlists.
4. The deterministic screener executes against ingested financial metric rows and returns matches with coverage/provenance information.
5. Strategies and runs can be saved, revisited, duplicated, and audited where persistence is configured.

Important scope limits documented for the screener: NSE/BSE listed equities; annual and supported TTM metrics; indexed-universe coverage rather than assured full-market coverage; no selection of consolidated versus standalone reporting; missing values are excluded rather than treated as zero; stale indexed rows can be flagged.

### E. Company comparison

Users can compare companies, discover peers, inspect benchmarks and historical performance, request optional AI commentary, and save/reopen comparisons. Numeric outputs are intended to remain deterministic and subject to source-period/currency compatibility.

### F. Alerts and notifications

Users configure price thresholds/crossings, percentage moves, volume surges, financial metrics, and corporate-event triggers. An in-process scheduler evaluates rules, records events, applies cooldown/idempotency behavior, and populates an in-app notification center with unread/read handling and preferences.

### G. Portfolio tracking

Users create multiple portfolios and append ledger transactions such as BUY, SELL, DIVIDEND, SPLIT, DEPOSIT, WITHDRAWAL, and FEE. Backend accounting reconstructs positions and cash, uses weighted-average cost basis, rejects short sales, and computes valuation, realized/unrealized results, allocation, historical performance, and benchmark comparisons. CSV import has a preview/confirmation flow; export is designed to mitigate spreadsheet formula injection.

### H. Research workbench

Users create research projects, select templates, assemble structured reports from deterministic domain data, add research notes, and review report/version history. AI can assist with report text where enabled; evidence should remain traceable to backend-provided data. Persistence of research artifacts must be verified against the deployed database schema rather than inferred from the presence of repository code alone.

### I. Operations and service diagnostics

The API provides service discovery, liveness/readiness/dependency checks, metrics, and API docs. Background ingestion and alert schedulers are in-process services. This is operationally simple for a single API instance but needs explicit coordination/leadership and durable job semantics if multiple instances are run.

## 6. API capability map

The `/api/v1` API groups include:

- Health, readiness, dependencies, and metrics.
- Auth/session, user profile/preferences, and account lifecycle.
- Stock search, resolution, quote, history, profile, performance, and instrument ingestion.
- Market overview/provider status and financial analysis/statements/health score.
- AI research, comparison analysis, and screener metric interpretation.
- Watchlists, favorites, watchlist news, news feeds/details/summaries, and announcements.
- Alert rule management/evaluation/events and notification preferences/read state.
- Portfolio management, transaction CRUD, holdings, summary, allocation, performance, and import/export.
- Deterministic screener execution, metric catalog, templates, saved screens, and run history.
- Company comparison, peers, benchmarks, history, saved comparisons, and optional AI analysis.
- Research projects, templates, reports, notes, exports, and version history.

The live route registry is the best implementation-level source. The root README and some static API documentation still describe only early phases and older HTTP methods/paths, so API contracts should be reconciled with the actual route modules and generated OpenAPI document.

## 7. Data model and integrations

Nine SQL migration files exist under `supabase/migrations/`. They cover:

- Financial screener metrics and coverage.
- User profiles/preferences, watchlists, items, and favorites.
- News, company-news associations, announcements, and ingestion runs.
- Alert rules/events/deliveries and alert preferences.
- Portfolios, transactions, and snapshots.
- Saved screens and screen runs.
- Saved comparisons.
- Research projects, reports/versions, and notes.
- Canonical market instruments, daily observations, and calculation-version metadata.

Most user-specific tables are intended to use owner keys and Row-Level Security policies. The local review confirmed migration files in the repository, not that every migration has been applied successfully to the currently configured production database.

External data is not one uniform “live feed”:

- Angel One is the intended primary live quote provider for supported Indian instruments when credentials are configured.
- Yahoo Finance is used for fallback/delayed/history/fundamental/FX data as applicable.
- Google News RSS and exchange disclosure sources support news/events.
- Gemini is optional and should be treated as interpretive assistance, not a financial data source.

Never infer provider coverage, quote freshness, authorization/licensing, or database availability merely from successful compilation. Each deployment needs a live verification run.

## 8. Data integrity, safety, and product boundaries

Implemented safeguards documented or visible in source include deterministic financial calculators, explicit missing-data handling, input validation, evidence identifiers and validation for AI outputs, API rate limits, request IDs, ownership checks, cache bounds, and transaction validation.

The key data-quality principle should be: unavailable data remains unavailable; do not silently substitute plausible-looking values. This needs to be enforced consistently in portfolio valuation, persisted research, provider fallbacks, and all user-visible metrics.

The AI research design is intentionally bounded: the model receives selected context rather than unrestricted database/tool access; the backend owns evidence records; output schema and evidence references are validated; numeric prose/recommendations are restricted in the research flow. This reduces—but cannot eliminate—model error. Qualitative AI output still requires user judgment.

## 9. Gaps, inconsistencies, and recommended fixes

The following are actionable findings from this repository snapshot. Severity here is a prioritization aid, not a formal security rating.

| Priority | Finding | Evidence/impact | Recommended action |
|---|---|---|---|
| **P1 — correctness** | Portfolio FX can return a hard-coded USD/INR baseline (`84.0`) after provider failure and no cached quote. It is labelled `fallback_estimate` and stale, but remains a numeric exchange rate that downstream valuation could consume. | `backend/src/portfolio/services/currencyService.ts` | Prefer an unavailable/error state (or require explicit opt-in to estimate); ensure portfolio totals exclude/clearly mark unpriced cross-currency holdings and never present the estimate as observed FX. Add tests for provider-down valuation. |
| **P1 — operations** | Readiness marks the database check `degraded` on an outage but computes `ready` as false only when a check is `error`. A process can therefore report `ready: true` while its database is degraded. Dependency reporting also infers database status largely from environment configuration rather than a live probe. | `backend/src/services/healthService.ts` | Define critical dependencies and make readiness false when a required dependency is unavailable; report configured and reachable as separate fields; add route-level tests for missing credentials, database timeout, and degraded dependencies. |
| **P1 — data durability** | Several repositories explicitly retain in-memory fallback paths. Process-local state is lost on restart and not shared across replicas; fallback can make a write appear successful without durable persistence. Migration files and historical docs disagree on what was applied remotely. | `backend/src/market/observations/observationRepository.ts`, health status messaging, repository persistence notes | Audit each repository's read/write fallback behavior. In production, fail private-data writes when persistence is unavailable or return an explicit non-durable status; ensure readiness reflects required persistence. Verify migrations against the target database and record the applied migration version. |
| **P2 — validation/test** | `FRONTEND_URL` is only a string in the environment schema, while `backend/tests/env.test.ts` expects an invalid URL to be rejected. This is the deterministic failing test in the current run. | `backend/src/config/env.ts`, `backend/tests/env.test.ts` | Decide the actual contract, validate URL(s) if they are intended to be URLs, update parsing for comma-separated allowed origins as appropriate, and keep the test aligned. |
| **P2 — test reliability** | The full suite hit a 5-second timeout in a Phase 8 news repository test under suite load. The same Phase 8 file passed when rerun in isolation (22/22), suggesting contention/flakiness rather than a stable functional failure. | `backend/tests/phase8News.test.ts` | Identify why the test is slow (I/O, fake timers, shared state); isolate external work and use deterministic mocks. Only raise timeout if the test's expected runtime is genuinely longer. |
| **P2 — documentation truth** | README and architecture docs still contain Phase 1/early-phase descriptions (placeholders, providers not calling APIs, only phases through 10). Other audit documents conflict about migration application, cache/Redis state, route counts, and readiness/metrics. Some API documentation uses different methods/paths from the current route registry. | `README.md`, `docs/architecture.md`, `docs/api.md`, phase 14–18 reports | Establish source-of-truth owners; update the README, architecture/API docs and deployment guide from current code; label historical reports with snapshot date and distinguish repository evidence from remote production verification. |
| **P2 — multi-instance jobs** | Alert evaluation and news ingestion are in-process background workers. Running multiple backend replicas may run duplicate schedules or ingest work unless there is a cross-instance lease/queue. | `backend/src/alerts/services/alertScheduler.ts`, `backend/src/news/jobs/ingestionJob.ts` | Before horizontal scaling, add a durable queue/leader lease or prove idempotency and single-run locking across instances; add multi-instance tests and operational alerts. |
| **P2 — market data auditability** | Daily observation writes assign `split_adjusted` and `verified` quality values to stored rows. Confirm those values are justified by each actual provider response and adjustment method before using them as audited truth. | `backend/src/market/observations/observationRepository.ts` | Preserve provider-reported adjustment semantics and validation evidence; distinguish normalized, inferred, and independently reconciled data; add split/dividend reconciliation tests. |
| **P3 — UAT and coverage** | The UAT documents explicitly leave human stakeholder sign-off pending. Backend tests cover numerous APIs and logic flows, but this does not prove browser usability, accessibility, mobile behavior, or live-provider correctness for every deployment. | `docs/phase-18-uat-checklist-and-results.md` and test suite | Run a named stakeholder walkthrough against staging; add browser-level tests for sign-in, core research, portfolio, alerts, and error states; record observed data providers and date. |

### Documentation contradictions that need explicit reconciliation

- `README.md` describes Phase 1–10 and says market calls are future/no-live-call, while current code includes live provider clients and later areas such as comparison and research workbench.
- `docs/architecture.md` describes only placeholder frontend pages and early market/AI boundaries.
- Historical readiness/release reports state that all tests pass, but the current local execution had two failures (one persistent configuration validation failure and one timeout that passed in isolation).
- Historical reports make claims about remote migration application and live data counts. Those were not reverified during this repository-only review and should not be repeated as current facts without fresh evidence.
- `docs/phase13-production-readiness-audit.md` lists several capabilities as missing that now exist (such as readiness/metrics, CI, Docker assets, and rate limiting).

## 10. Suggested roadmap

### Before public production use

1. Fix and rerun the `FRONTEND_URL` validation contract; make the full test suite reliably green.
2. Correct readiness semantics and exercise degraded/missing database conditions.
3. Remove or explicitly gate estimate-based FX valuation; confirm missing FX never becomes an apparently authoritative total.
4. Audit all production fallbacks and distinguish durable writes from in-memory-only success.
5. Verify the nine migration files against a fresh staging database and verify backups/restore procedures.
6. Complete human UAT, provider/market-data verification, CORS/origin review, secret handling, and public DNS/TLS checks.
7. Update the README, API/OpenAPI documentation, architecture, and release checklist to reflect current implementation.

### Near-term product and engineering improvements

- Durable/distributed job execution for alerts and ingestion, with retry/backoff, leases, and run visibility.
- Stronger audit trails for source timestamps, corporate actions, restatements, statement scope, and calculation versions.
- Better screener universe coverage reporting, stale-data controls, and scheduled metric refresh monitoring.
- Browser E2E and accessibility testing on the main workflows; consistent loading, empty, stale, and provider-error states.
- User-configurable delivery channels (email/webhook/push) with consent, retries, and delivery status, building on in-app notifications.
- Research report collaboration, export formats, report provenance/version diffs, and explicit source scope.
- Security/privacy policy, data-provider licensing review, retention/deletion verification, and disaster-recovery rehearsals.

## 11. Validation details and caveats

Commands executed from the project workspace:

```text
npm run lint       PASS
npm run typecheck  PASS
npm run build      PASS
npm test           258 passed / 2 failed (31 test files)
```

The two failures in the full test run were:

1. `backend/tests/env.test.ts` — `rejects an invalid frontend origin`: the schema accepts `FRONTEND_URL: "not-a-url"`.
2. `backend/tests/phase8News.test.ts` — one 5-second timeout during the full suite. On an isolated rerun, the Phase 8 tests passed; the environment test still failed.

The test/build results describe this local working tree and do not establish that production credentials, live provider accounts, the remote Supabase database, or external services are healthy. A pre-existing dirty worktree was present during review; those unrelated changes were not modified. No live production database or provider claims in historical documents were independently revalidated here.

## 12. Useful repository references

- [Root README](../README.md)
- [Architecture](./architecture.md)
- [API conventions](./api.md)
- [Market data](./market-data.md)
- [AI research](./ai-research.md)
- [Screener](./screener.md)
- [Portfolio implementation](./phase10-portfolio-tracking.md)
- [Comparison implementation](./phase12-company-comparison-peer-benchmarking.md)
- [Research workbench and later phase reports](.)
- [Deployment guide](./deployment.md)
- [Production release recommendation](./phase-18-release-recommendation.md)
- [UAT checklist and results](./phase-18-uat-checklist-and-results.md)

## 13. Reusable context for another generative AI

The block below can be copied into a follow-up AI prompt. Ask the next AI to validate assumptions against the repository and avoid inventing current production status.

> You are reviewing EquityLensAI, a TypeScript monorepo for equity research and market intelligence. It uses Next.js 15/React 19 on the frontend, Express/TypeScript on the backend, a shared contracts workspace, Supabase PostgreSQL via PostgREST and SQL migrations, and optional server-side Gemini integration. Features include NSE/BSE instrument search and stock detail, market quotes/history, company profiles and financial ratios/health scores, news and corporate announcements, deterministic and natural-language screening, company/peer/benchmark comparisons, auth/profile/preferences, favorites/watchlists, alerts/in-app notifications, transaction-ledger portfolios, and a research-project/report workbench. This is not a trading platform.
>
> The codebase review on 2026-12-23 found lint, typecheck, and production build passing. The backend test suite had 258/260 passing: one test expects invalid `FRONTEND_URL` to fail but the schema currently accepts it; a Phase 8 test timed out in the full run but passed when rerun in isolation. Human UAT sign-off remains pending in the project documentation. Important risks to assess first: portfolio FX can fall back to a hard-coded 84 USD/INR estimate; readiness can still return `ready: true` when a database check is degraded; in-memory persistence fallbacks may lose writes on restart or across replicas; background jobs are process-local; and project docs conflict with current code. Nine SQL migration files are present, but their live application status was not reverified. Treat historic production metrics and live-provider claims as unverified until rerun.
>
> Prioritize correctness, data provenance, durable persistence, multi-tenant privacy, and production operability. For each proposed feature or fix, cite the affected modules, describe expected behavior and migration/API/UI impact, include tests and rollout considerations, and clearly distinguish confirmed defects from hypotheses. Do not fabricate market data, deployment status, user counts, or financial performance.
