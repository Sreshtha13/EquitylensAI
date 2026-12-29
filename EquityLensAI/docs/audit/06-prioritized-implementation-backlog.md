# EquityLensAI — Prioritized Implementation Backlog

**Date:** 2026-12-29  
**Rule:** Future work only. This audit did not modify source.  
**Architecture constraint:** Preserve Express + PostgREST + existing services. Do not add Prisma, mock market data, or duplicate modules.

Each item lists exact files expected to change.

---

## P0 — Correctness, security, data integrity, broken core

### P0-01 Restore Phase 5 schema RLS so migrations can apply and inventory tests pass

**Why:** `CREATE POLICY` without `ENABLE ROW LEVEL SECURITY` fails on Postgres. `migrationInventory.test.ts` currently fails on `dividend_events`. `alert_execution_runs` has no RLS.

**Files:**

- `supabase/migrations/20261231120000_phase5_portfolio_market_intelligence.sql` (or a new additive follow-up migration if 16 is already applied anywhere — apply status **UNVERIFIED**)
- `backend/src/db/migrationInventory.ts`
- `backend/tests/migrationInventory.test.ts`
- `backend/tests/rlsInventory.test.ts`

### P0-02 Restore OpenAPI contract for Phase 5 portfolio routes and add calendar to inventory

**Why:** `apiContract.test.ts` fails on 11 undocumented portfolio routes. Calendar is invisible to the contract scanner.

**Files:**

- `backend/src/docs/openapi.ts`
- `backend/src/docs/routeInventory.ts`
- `docs/openapi.json`
- `backend/src/routes/index.ts` (catalog completeness)
- `backend/tests/apiContract.test.ts` (only if inventory rules change)

### P0-03 Admin and ingest authorization

**Why:** Any authenticated user can hit `/admin/*`, trigger instrument/news ingest, and run global alert evaluation. Calendar ingest is an unauthenticated GET.

**Files:**

- `backend/src/routes/adminRoutes.ts`
- `backend/src/controllers/adminFinancialDataController.ts`
- `backend/src/routes/stocksRoutes.ts`
- `backend/src/routes/newsRoutes.ts`
- `backend/src/routes/calendarRoutes.ts`
- `backend/src/controllers/calendarController.ts`
- `backend/src/routes/alertsRoutes.ts`
- `backend/src/controllers/alertsController.ts`
- `backend/src/middleware/requireAuth.ts` (only if role claims are added)
- New admin-role helper under `backend/src/middleware/` if needed
- `backend/tests/securityCrossUser.test.ts` and new authz tests

### P0-04 Fail closed on private persistence errors

**Why:** Alert list returns empty success on PostgREST failure. Phase 5 broker list falls back to process memory.

**Files:**

- `backend/src/alerts/repositories/alertRepository.ts`
- `backend/src/portfolio/repositories/phase5PortfolioRepository.ts`
- Other repositories with the same `if (ok && data)` empty/memory pattern (search `backend/src/**/repositories`)
- `backend/tests/persistence.test.ts`

### P0-05 Staging migration apply and live RLS proof

**Why:** Hardening + migrations 11–16 apply status is UNVERIFIED. Live JWT matrix never ran.

**Files / artifacts:**

- `docs/phase-2/POST-RLS-MIGRATION-CHECKLIST.md` (update after apply)
- `backend/tests/liveRlsIsolation.test.ts` (extend beyond skip guard)
- `docs/audit/P1_MIGRATION_VERIFICATION_REPORT.md` (historical; new evidence belongs in a new report)
- Ops: staging Supabase project, not production `ywbgmgszdjiylmzgwjvz`

### P0-06 Keep CI green after P0-01/P0-02

**Files:**

- `.github/workflows/ci.yml` (no change required if tests pass)
- Failing tests listed above

---

## P1 — Incomplete core product capabilities

### P1-01 Alert preference enforcement and real settings UI

**Files:**

- `backend/src/alerts/services/alertEvaluationService.ts`
- `backend/src/validation/alertSchemas.ts`
- `frontend/app/settings/preferences/page.tsx`
- `frontend/services/api/notifications.ts`
- `backend/tests/phase9AlertsNotifications.test.ts`

### P1-02 Corporate-event and watchlist-metric alerts

**Files:**

- `backend/src/alerts/evaluators/alertConditionEvaluator.ts`
- `backend/src/alerts/services/alertEvaluationService.ts`
- `frontend/components/alerts/CreateAlertModal.tsx`
- `packages/shared/src/domain.ts` (only if contracts change)
- `backend/tests/phase9AlertsNotifications.test.ts`

### P1-03 Wire alert scheduler env; stop ignoring deploy config

**Files:**

- `backend/src/config/env.ts`
- `backend/src/server.ts`
- `backend/src/alerts/services/alertScheduler.ts`
- `.env.example`
- `backend/.env.example`
- `backend/tests/env.test.ts`

### P1-04 News / EOD scheduling defaults and docs

**Files:**

- `backend/src/server.ts`
- `backend/src/modules/financial-data/jobs/job-scheduler.service.ts`
- `backend/src/config/env.ts`
- `docs/background-jobs-and-ingestion.md`
- `.env.example`

### P1-05 Calendar product path

**Files:**

- `frontend/app/calendar/page.tsx`
- `frontend/services/api/phase5.ts`
- `frontend/app/settings/preferences/page.tsx` (remove false copy or add real controls)
- `backend/src/routes/calendarRoutes.ts`
- `backend/src/calendar/calendarService.ts`
- `backend/src/validation/` (new calendar schemas)

### P1-06 Dashboard

**Files:**

- `frontend/app/dashboard/page.tsx`
- `frontend/components/layout/SiteHeader.tsx`
- Existing portfolio/watchlist/alert clients

### P1-07 Apply saved preferences in the shell

**Files:**

- `frontend/app/layout.tsx`
- `frontend/components/providers/AuthProvider.tsx`
- `frontend/app/settings/preferences/page.tsx`
- `frontend/app/login/page.tsx` (landing page after login)

### P1-08 Portfolio intelligence UX completeness

**Files:**

- `frontend/components/portfolio/PortfolioIntelligencePanel.tsx`
- `frontend/app/portfolio/[portfolioId]/page.tsx`
- `frontend/services/api/phase5.ts`
- `backend/src/controllers/portfolioController.ts` (broker body validation)
- `backend/src/routes/portfolioRoutes.ts`
- `backend/tests/phase5PortfolioIntelligence.test.ts` (add HTTP coverage)

### P1-09 Research workspace peers/news tabs or remove dead types

**Files:**

- `frontend/app/research/[researchId]/page.tsx`

### P1-10 Risk and compare loading/error states

**Files:**

- `frontend/app/risk/page.tsx`
- `frontend/app/compare/page.tsx`
- `frontend/components/compare/SaveComparisonModal.tsx`

### P1-11 Canonical vs legacy quote cutover plan (no rewrite of working MarketService)

**Files:**

- `frontend/app/stocks/[exchange]/[symbol]/page.tsx`
- `frontend/hooks/useCanonicalInstrument.ts`
- `frontend/app/stocks/page.tsx`
- `backend/src/market/marketService.ts`
- `backend/src/modules/financial-data/services/instrumentDataService.ts`

### P1-12 Frontend test harness

**Files:**

- `frontend/package.json`
- New `frontend` test config and first route tests
- `.github/workflows/ci.yml`

### P1-13 Next.js middleware for private pages

**Files:**

- `frontend/middleware.ts` (new)
- `frontend/components/providers/AuthProvider.tsx`

### P1-14 Durable financial statements on the read path

**Files:**

- `backend/src/financial/financialService.ts`
- `backend/src/modules/financial-data/repositories/financialStatementRepository.ts`
- `backend/src/modules/financial-data/ingestion/financial-statement.service.ts`
- `frontend/hooks/useFinancial.ts`

### P1-15 Email delivery (after preferences enforcement)

**Files:**

- New sender under `backend/src/alerts/` or `backend/src/notifications/`
- `backend/src/alerts/services/alertEvaluationService.ts`
- `backend/src/config/env.ts`
- `notification_deliveries` repository
- `render.yaml` / `.env.example`

---

## P2 — Secondary capabilities and licensed data

### P2-01 Structured shareholding feed (only with a real provider)

**Files:**

- `backend/src/modules/financial-data/services/shareholdingService.ts`
- `backend/src/modules/financial-data/ingestion/shareholding.service.ts`
- `backend/src/modules/financial-data/jobs/job-worker.service.ts`
- `backend/src/risk/rules.ts`
- `frontend/components/stock/ShareholdingSection.tsx`

### P2-02 Segment financials provider

**Files:**

- `backend/src/financial/segmentFinancialsService.ts`
- `frontend/components/stock/SegmentSection.tsx`

### P2-03 Market breadth and FII/DII

**Files:**

- `backend/src/market/marketIntelligenceService.ts`
- `frontend/app/market/page.tsx`

### P2-04 Mutual fund NAV and ETF analytics

**Files:**

- `backend/src/portfolio/services/portfolioAllocationService.ts`
- New NAV adapter under existing financial-data providers
- Portfolio UI

### P2-05 Broker statement parsers

**Files:**

- `backend/src/portfolio/services/portfolioImportExportService.ts`
- `frontend/components/portfolio/ImportExportModal.tsx`

### P2-06 Redis L2 behind existing CacheManager

**Files:**

- `backend/src/market/cache/cacheManager.ts`
- `backend/src/config/env.ts`
- `backend/package.json`

### P2-07 Corporate action adjusted history productization

**Files:**

- `backend/src/modules/financial-data/services/historicalPriceAdjustmentService.ts`
- `backend/src/modules/financial-data/services/corporateActionAdjustmentService.ts`
- Stock chart/history clients

### P2-08 Data quality on the ingest hot path

**Files:**

- `backend/src/modules/financial-data/quality/data-quality.service.ts`
- `backend/src/modules/financial-data/ingestion/ingestion-pipeline.ts`

### P2-09 Quote reconciliation enablement

**Files:**

- `backend/src/modules/financial-data/quality/quote-reconciliation.helper.ts`
- `backend/src/config/env.ts`

### P2-10 Validation gaps

**Files:**

- `backend/src/routes/watchlistsRoutes.ts`
- `backend/src/routes/marketRoutes.ts`
- `backend/src/controllers/marketController.ts`
- `backend/src/routes/userRoutes.ts`
- `backend/src/routes/notificationsRoutes.ts`
- `backend/src/controllers/calendarController.ts`

### P2-11 Auth UX nits

**Files:**

- `frontend/app/register/page.tsx`
- `frontend/app/favorites/page.tsx`
- `frontend/app/settings/profile/page.tsx`
- `frontend/app/settings/security/page.tsx`
- `frontend/app/copilot/page.tsx`

### P2-12 Saved comparisons in nav

**Files:**

- `frontend/components/layout/SiteHeader.tsx`

### P2-13 Documentation reconciliation

**Files:**

- `README.md`
- `docs/architecture.md`
- `docs/phase-2/02-implementation-tracker.md`
- `docs/phase-2/12-phase-2-completion-report.md`
- `docs/phase-2/11-acceptance-criteria-verification.md`
- `docs/phase9-alerts-notifications.md`

---

## P3 — Nice to have

### P3-01 Push notifications

**Files:** notification schema already allows `push`; new delivery worker + client.

### P3-02 In-app password change

**Files:** `frontend/app/settings/security/page.tsx`, `backend/src/routes/authRoutes.ts`, `backend/src/services/authService.ts`

### P3-03 Chart click-through to symbol

**Files:** `frontend/components/stock/StockChart.tsx`

### P3-04 Remove or quarantine unwired shareholding job until a feed exists

**Files:** `backend/src/modules/financial-data/ingestion/shareholding.service.ts`

### P3-05 Metrics endpoint hardening

**Files:** `backend/src/routes/index.ts`, `backend/src/controllers/healthController.ts`

### P3-06 Tighten CORS preview wildcards and CSP after docs hosting decision

**Files:** `backend/src/app.ts`

### P3-07 Home/README copy update for current product surface

**Files:** `frontend/app/page.tsx`, `README.md`

---

## Recommended sequence

1. P0-01 → P0-02 → P0-06 (make schema/contract/CI truthful)
2. P0-03 → P0-04 (authz and fail-closed persistence)
3. P0-05 (staging apply + RLS) before relying on new tables in production
4. P1-01 → P1-02 → P1-03 → P1-04 (alerts and jobs behave as configured)
5. P1-05 → P1-08 → P1-06 → P1-07 (calendar, portfolio intelligence, dashboard, preferences)
6. P1-11 → P1-14 (data-path consolidation without replacing MarketService)
7. P1-12 → P1-13 (frontend safety nets)
8. P1-15 email
9. P2 licensed feeds only when providers exist
10. P2 Redis / quality / docs
11. P3 polish

---

## Exact file index (future tasks)

```text
.env.example
.github/workflows/ci.yml
README.md
backend/.env.example
backend/package.json
backend/src/alerts/evaluators/alertConditionEvaluator.ts
backend/src/alerts/repositories/alertRepository.ts
backend/src/alerts/services/alertEvaluationService.ts
backend/src/alerts/services/alertScheduler.ts
backend/src/app.ts
backend/src/calendar/calendarService.ts
backend/src/config/env.ts
backend/src/controllers/adminFinancialDataController.ts
backend/src/controllers/alertsController.ts
backend/src/controllers/calendarController.ts
backend/src/controllers/healthController.ts
backend/src/controllers/marketController.ts
backend/src/controllers/portfolioController.ts
backend/src/db/migrationInventory.ts
backend/src/docs/openapi.ts
backend/src/docs/routeInventory.ts
backend/src/financial/financialService.ts
backend/src/financial/segmentFinancialsService.ts
backend/src/market/cache/cacheManager.ts
backend/src/market/marketIntelligenceService.ts
backend/src/market/marketService.ts
backend/src/middleware/requireAuth.ts
backend/src/modules/financial-data/ingestion/financial-statement.service.ts
backend/src/modules/financial-data/ingestion/ingestion-pipeline.ts
backend/src/modules/financial-data/ingestion/shareholding.service.ts
backend/src/modules/financial-data/jobs/job-scheduler.service.ts
backend/src/modules/financial-data/jobs/job-worker.service.ts
backend/src/modules/financial-data/quality/data-quality.service.ts
backend/src/modules/financial-data/quality/quote-reconciliation.helper.ts
backend/src/modules/financial-data/repositories/financialStatementRepository.ts
backend/src/modules/financial-data/services/corporateActionAdjustmentService.ts
backend/src/modules/financial-data/services/historicalPriceAdjustmentService.ts
backend/src/modules/financial-data/services/instrumentDataService.ts
backend/src/modules/financial-data/services/shareholdingService.ts
backend/src/portfolio/repositories/phase5PortfolioRepository.ts
backend/src/portfolio/services/portfolioAllocationService.ts
backend/src/portfolio/services/portfolioImportExportService.ts
backend/src/risk/rules.ts
backend/src/routes/adminRoutes.ts
backend/src/routes/alertsRoutes.ts
backend/src/routes/authRoutes.ts
backend/src/routes/calendarRoutes.ts
backend/src/routes/index.ts
backend/src/routes/marketRoutes.ts
backend/src/routes/newsRoutes.ts
backend/src/routes/notificationsRoutes.ts
backend/src/routes/portfolioRoutes.ts
backend/src/routes/stocksRoutes.ts
backend/src/routes/userRoutes.ts
backend/src/routes/watchlistsRoutes.ts
backend/src/server.ts
backend/src/services/authService.ts
backend/src/validation/alertSchemas.ts
backend/tests/apiContract.test.ts
backend/tests/env.test.ts
backend/tests/liveRlsIsolation.test.ts
backend/tests/migrationInventory.test.ts
backend/tests/persistence.test.ts
backend/tests/phase5PortfolioIntelligence.test.ts
backend/tests/phase9AlertsNotifications.test.ts
backend/tests/rlsInventory.test.ts
backend/tests/securityCrossUser.test.ts
docs/architecture.md
docs/background-jobs-and-ingestion.md
docs/openapi.json
docs/phase-2/02-implementation-tracker.md
docs/phase-2/11-acceptance-criteria-verification.md
docs/phase-2/12-phase-2-completion-report.md
docs/phase-2/POST-RLS-MIGRATION-CHECKLIST.md
docs/phase9-alerts-notifications.md
frontend/app/calendar/page.tsx
frontend/app/compare/page.tsx
frontend/app/copilot/page.tsx
frontend/app/dashboard/page.tsx
frontend/app/favorites/page.tsx
frontend/app/layout.tsx
frontend/app/login/page.tsx
frontend/app/market/page.tsx
frontend/app/page.tsx
frontend/app/portfolio/[portfolioId]/page.tsx
frontend/app/register/page.tsx
frontend/app/research/[researchId]/page.tsx
frontend/app/risk/page.tsx
frontend/app/settings/preferences/page.tsx
frontend/app/settings/profile/page.tsx
frontend/app/settings/security/page.tsx
frontend/app/stocks/[exchange]/[symbol]/page.tsx
frontend/app/stocks/page.tsx
frontend/components/alerts/CreateAlertModal.tsx
frontend/components/compare/SaveComparisonModal.tsx
frontend/components/layout/SiteHeader.tsx
frontend/components/portfolio/ImportExportModal.tsx
frontend/components/portfolio/PortfolioIntelligencePanel.tsx
frontend/components/providers/AuthProvider.tsx
frontend/components/stock/SegmentSection.tsx
frontend/components/stock/ShareholdingSection.tsx
frontend/components/stock/StockChart.tsx
frontend/hooks/useCanonicalInstrument.ts
frontend/hooks/useFinancial.ts
frontend/middleware.ts
frontend/package.json
frontend/services/api/notifications.ts
frontend/services/api/phase5.ts
packages/shared/src/domain.ts
render.yaml
supabase/migrations/20261231120000_phase5_portfolio_market_intelligence.sql
```
