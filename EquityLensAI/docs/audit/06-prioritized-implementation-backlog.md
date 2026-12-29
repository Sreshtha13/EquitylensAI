# Prioritized Implementation Backlog

**Audit date:** 2025-12-29  
**Ordering principle:** Fix correctness, security, and contract drift before new features. Preserve existing architecture; extend repositories and routes rather than parallel modules.

---

## P0 — Do first (1–2 weeks)

| # | Work item | Feature IDs | Key files to modify |
|---|-----------|---------------|---------------------|
| 1 | Enable RLS + policies on Phase 5 public/service tables (`dividend_events`, `investment_events`, `tax_rule_versions`, `alert_execution_runs`) | AUTH-007, TD-P0-01 | `supabase/migrations/20261231120000_phase5_portfolio_market_intelligence.sql` (new follow-up migration preferred), `migrationInventory.test.ts` |
| 2 | Document Phase 5 portfolio + calendar routes in OpenAPI; fix `routeInventory.ts` to include `calendarRoutes.ts` | PLT-004, TD-P0-05/06 | `backend/src/docs/openapi.ts`, `backend/src/docs/routeInventory.ts`, `docs/openapi.json` |
| 3 | Restore green `apiContract.test.ts` | BRK-001 | Same as #2 |
| 4 | Fix volume alert test or standardize alert title locale | ALT-007, BRK-003 | `backend/src/alerts/**/alertConditionEvaluator.ts` or `backend/tests/phase9AlertsNotifications.test.ts` |
| 5 | Decide calendar `GET /events` auth + rate limits | TD-P1-11, CAL-001 | `backend/src/routes/calendarRoutes.ts`, `calendarService.ts` |
| 6 | Phase 5 repository: DB-first persistence, restrict memory mirror to test | TD-P0-03, PF-207 | `backend/src/portfolio/repositories/phase5PortfolioRepository.ts`, related services |

---

## P1 — Core product completeness (2–6 weeks)

| # | Work item | Feature IDs | Key files |
|---|-----------|---------------|-----------|
| 7 | Apply & verify migrations phase 3–5 on Supabase; run `liveRlsIsolation.test.ts` | MISS-18, MISS-34 | `supabase/migrations/*.sql`, CI secrets |
| 8 | Frontend auth hardening (optional middleware + preserve API checks) | UI-002, TD-P0-02 | `frontend/middleware.ts` (new), `hooks/useAuth.ts` |
| 9 | Calendar UI: subscriptions + reminders (settings section) | CAL-003, CAL-004, MISS-07/08 | `frontend/app/calendar/page.tsx`, `frontend/app/settings/**`, `phase5.ts` |
| 10 | Portfolio intelligence UI: brokers, reconciliation, consolidated holdings | PF-207–209, MISS-11/12 | `frontend/components/portfolio/PortfolioIntelligencePanel.tsx`, new subcomponents |
| 11 | Wire `resolveStock` / `InstrumentSearch` on valuation & risk pages | VAL-001, RSK-002 | `frontend/app/valuation/page.tsx`, `frontend/app/risk/page.tsx` |
| 12 | Financial data worker enablement + admin minimal UI or runbook | FIN-010, MISS-13 | `backend/src/server.ts`, `backend/src/routes/adminRoutes.ts`, optional `frontend/app/admin/*` |
| 13 | Alert scheduler env gate (`ALERT_SCHEDULER_ENABLED`) | ALT-003, TD-P1-05 | `backend/src/alerts/services/alertScheduler.ts`, `backend/src/server.ts` |
| 14 | Data quality investigation for extreme multiples | FIN-001, CMP-001, TD-P1-06 | `backend/src/financial/**`, `backend/src/compare/**` |
| 15 | Freshness labeling: map `observedAt` + session calendar to UI badge | MKT-002, TD-P1-07 | `frontend/components/market/QuoteCard.tsx`, `backend/src/market/marketService.ts` |
| 16 | Register page `redirect` query parity with login | AUTH-001, TD-P2-06 | `frontend/app/register/page.tsx` |
| 17 | Extend alert evaluator for Phase 5 types | ALT-006, MISS-19 | `backend/src/alerts/**`, migration types |

---

## P2 — Enhancements

| # | Work item | Feature IDs | Key files |
|---|-----------|---------------|-----------|
| 18 | Implement dashboard or remove route | UI-001, MISS-01 | `frontend/app/dashboard/page.tsx`, `SiteHeader.tsx` |
| 19 | Email notifications via Resend | DEL-001, MISS-02 | `backend/src/notifications/**` (new sender), env docs |
| 20 | Canonical instruments migration for stock pages | MKT-011, MISS-17 | `frontend/hooks/useStocks.ts`, `stocks/[exchange]/[symbol]/page.tsx` |
| 21 | Copilot UI links for explain / bull-bear / peers | CP-005, MISS-15 | `frontend/app/copilot/page.tsx`, `copilotRoutes.ts` |
| 22 | Screener run history page | SCR-005, MISS-14 | `frontend/app/screener/runs/page.tsx` (new) |
| 23 | OpenAPI + index catalog sync for valuation calculate/scenarios | VAL-004 | `backend/src/routes/index.ts`, `openapi.ts` |
| 24 | Broker CSV templates + validation messages | PF-105, MISS-04 | `ImportExportModal.tsx`, import services |
| 25 | Frontend test harness (smoke + API client mocks) | TD-P1-09 | `frontend/package.json`, `vitest.config.ts` (new) |

---

## P3 — Nice-to-have

| # | Work item | Feature IDs |
|---|-----------|---------------|
| 26 | Redis or distributed cache (only if horizontal scale required) | TD-P2-09 |
| 27 | MF NAV provider integration | MISS-05, PF-210 |
| 28 | Licensed FII/DII breadth | MISS-06, MKT-020 |
| 29 | Shareholding change alerts | UI-003, MISS-24 |
| 30 | Remove duplicate `v1Router` root mount if clients standardized on `/api/v1` | TD-P1-04, `app.ts` |

---

## Recommended sequence (milestones)

```mermaid
flowchart LR
  M1[M1 Security + contracts] --> M2[M2 Phase 5 persistence + UI]
  M2 --> M3[M3 Ops: workers + alerts]
  M3 --> M4[M4 Data quality + UX truthfulness]
  M4 --> M5[M5 Dashboard + notifications + polish]
```

1. **M1:** Items 1–6 (RLS, OpenAPI, tests green, calendar auth decision, phase5 repo).  
2. **M2:** Items 7–11 (migrations live, calendar + portfolio panels, instrument pickers).  
3. **M3:** Items 12–13, 17 (ingestion ops, alert types, scheduler flag).  
4. **M4:** Items 14–15 (multiples, freshness).  
5. **M5:** Items 18–25+ (dashboard, email, frontend tests).

---

## Master file list for future implementation tasks

### Backend

- `backend/src/app.ts`
- `backend/src/server.ts`
- `backend/src/docs/openapi.ts`
- `backend/src/docs/routeInventory.ts`
- `backend/src/routes/index.ts`
- `backend/src/routes/calendarRoutes.ts`
- `backend/src/routes/portfolioRoutes.ts`
- `backend/src/portfolio/repositories/phase5PortfolioRepository.ts`
- `backend/src/portfolio/services/*` (intelligence, dividends, brokers, tax)
- `backend/src/alerts/services/alertScheduler.ts`
- `backend/src/alerts/**` (evaluator)
- `backend/src/market/marketService.ts`
- `backend/src/financial/**`
- `backend/src/compare/**`
- `backend/src/middleware/requireAuth.ts`
- `backend/src/modules/financial-data/jobs/*`
- `supabase/migrations/` (new RLS migration recommended rather than editing applied SQL)

### Frontend

- `frontend/middleware.ts` (new)
- `frontend/components/layout/SiteHeader.tsx`
- `frontend/app/dashboard/page.tsx`
- `frontend/app/calendar/page.tsx`
- `frontend/app/valuation/page.tsx`
- `frontend/app/risk/page.tsx`
- `frontend/app/copilot/page.tsx`
- `frontend/app/register/page.tsx`
- `frontend/app/settings/**`
- `frontend/components/portfolio/PortfolioIntelligencePanel.tsx`
- `frontend/components/market/QuoteCard.tsx`
- `frontend/services/api/phase5.ts`
- `frontend/package.json`

### Docs / CI

- `docs/openapi.json`
- `.github/workflows/*` (if contract tests enforced)
- `docs/deployment.md`, `docs/production-environment-variables.md`

---

## Success criteria per milestone

| Milestone | Exit criteria |
|-----------|---------------|
| M1 | `npm test` → 367/367 pass; `apiContract` + `migrationInventory` green; OpenAPI lists calendar + phase5 portfolio |
| M2 | Phase 5 features survive API restart with Supabase (no memory-only subscriptions); calendar subscriptions UI works |
| M3 | Worker documented/enabled in staging; alert types fire in integration test |
| M4 | Compare spot-check symbols within sane multiple ranges; UI shows delayed/stale when appropriate |
| M5 | Dashboard or route removed; at least smoke tests on 3 critical pages |

---

## Backlog totals

| Priority | Items |
|----------|------:|
| P0 | 6 |
| P1 | 11 |
| P2 | 8 |
| P3 | 5 |
| **Total** | **30** |