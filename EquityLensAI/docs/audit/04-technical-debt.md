# Technical Debt Register

**Audit date:** 2025-12-29  
**Priority:** P0 = correctness/security/data integrity · P1 = major capability · P2 = secondary · P3 = polish

---

## P0 — Critical

| ID | Category | Description | Evidence | Suggested remediation (future) |
|----|----------|-------------|----------|--------------------------------|
| TD-P0-01 | Security | Phase 5 migration creates `dividend_events`, `tax_rule_versions`, `investment_events`, `alert_execution_runs` without `enable row level security` | `migrationInventory.test.ts` fails on `dividend_events`; SQL `20261231120000_phase5_*.sql` | Add RLS + policies or document service-role-only access |
| TD-P0-02 | AuthZ | Client-side-only route protection; HTML/JS for protected routes downloadable without server session | No `middleware.ts`; P0 frontend audit | Optional Next middleware + keep API auth |
| TD-P0-03 | Data integrity | `phase5PortfolioRepository` always duplicates into process memory; partial entities never hit Postgres | `phase5PortfolioRepository.ts` | Align persistence model with other repos (DB-first, memory test-only) |
| TD-P0-04 | API auth | `requireAuth` → 503 `DATABASE_NOT_CONFIGURED` when Supabase missing (non-test) | `requireAuth.ts`, `authService.ts` | Clear dev bootstrap docs; fail-fast vs memory dev mode |
| TD-P0-05 | Contract | OpenAPI drift on 11 portfolio Phase 5 routes | `apiContract.test.ts` failure list | Update `openapi.ts`, `routeInventory.ts`, `docs/openapi.json` |
| TD-P0-06 | Contract | `routeInventory.ts` omits `calendarRoutes.ts` — contract tests under-report registered routes | `backend/src/docs/routeInventory.ts` vs `routes/index.ts` | Add calendar to `ROUTER_MOUNTS`; document calendar in OpenAPI |

---

## P1 — Important

| ID | Category | Description | Evidence |
|----|----------|-------------|----------|
| TD-P1-01 | Duplication | Parallel APIs: `/stocks/*` vs `/instruments/*` vs financial-data canonical layer | Two route modules + docs phase-2 architecture |
| TD-P1-02 | Duplication | News providers registered in `src/news/providers` and `modules/financial-data/providers/adapters` | Explorer backend inventory |
| TD-P1-03 | Duplication | `financialService` (live Yahoo) vs `financial-data` batch ingestion | Separate folders |
| TD-P1-04 | Routing | `v1Router` mounted at `/api/v1` and root in `app.ts` | Duplicate URL trees |
| TD-P1-05 | Operations | Alert scheduler ignores `ALERT_SCHEDULER_ENABLED` | `.env.example` vs `alertScheduler.ts` |
| TD-P1-06 | Data quality | Extreme valuation multiples on some symbols in compare/financial | P0 frontend route audit (INFY vs TCS) |
| TD-P1-07 | UX truthfulness | `freshness: live` when timestamps are hours old | Market/stock pages |
| TD-P1-08 | Testing | 3 failing backend tests block clean CI | 2025-12-29 `npm test` |
| TD-P1-09 | Testing | Zero frontend tests | `frontend/package.json` |
| TD-P1-10 | Persistence | Research/portfolio/copilot repos fall back to memory when DB 404 | phase-15 audit; test behavior |
| TD-P1-11 | Public API | `GET /calendar/events` unauthenticated | `calendarRoutes.ts` |

---

## P2 — Secondary

| ID | Category | Description | Evidence |
|----|----------|-------------|----------|
| TD-P2-01 | Dead config | `RESEND_API_KEY` validated in env but unused in `src/` | grep Resend |
| TD-P2-02 | Dead code | `unimplementedProvider.ts` not wired | market providers |
| TD-P2-03 | Docs | `index.ts` embedded endpoint catalog stale vs real routers (valuation calculate, calendar, tax/lots) | `routes/index.ts` JSON block |
| TD-P2-04 | Alerts | Phase 5 alert types in DB migration not in evaluator | phase5 implementation report |
| TD-P2-05 | Locale | Volume alert title uses Indian digit grouping; test expects US grouping | `phase9AlertsNotifications.test.ts` |
| TD-P2-06 | Register UX | `/register` ignores `redirect` query | P0 frontend audit |
| TD-P2-07 | Navigation | `/dashboard` placeholder not in header | `dashboard/page.tsx`, `SiteHeader.tsx` |
| TD-P2-08 | Performance | `phase8News.test.ts` slow (~15s); ingest 3–4s | baseline-logs |
| TD-P2-09 | Cache | No Redis; single-process memory cache only | package.json, phase-15 audit |
| TD-P2-10 | Admin | Admin routes without UI | `adminRoutes.ts` |

---

## P3 — Nice-to-have

| ID | Category | Description |
|----|----------|-------------|
| TD-P3-01 | Home health uses liveness only |
| TD-P3-02 | Screener run history API without dedicated page |
| TD-P3-03 | Client-side CSV exports only (compare/screener) |
| TD-P3-04 | Copilot backend analysis endpoints without UI deep links |

---

## Legacy vs active code paths

| Legacy | Active consumer | Recommendation (future) |
|--------|-----------------|-------------------------|
| `/stocks/*` symbol routes | All primary frontend flows | Gradual migration to `/instruments` + shared hooks |
| `supabaseRest` adapter | Older repositories | Complete migration to `postgrestRequest` |
| Disk `instruments-cache.json` | Boot `initializeInstruments()` | DB as source of truth when synced |
| Phase 10 portfolio `.../risk` | May overlap PF-203 | Document single canonical risk endpoint |

---

## Dead code candidates (verify before removal)

| Path | Reason |
|------|--------|
| `market/providers/unimplementedProvider.ts` | Not registered |
| Duplicate provider adapters (financial-data vs news) | Both may be invoked by different jobs — **do not delete without job audit** |

---

## Missing validation / error handling (samples)

| Area | Gap |
|------|-----|
| Calendar public list | No rate limit specific to wide date ranges |
| Valuation page | Manual symbol entry without `resolveStock` |
| Copilot upload | Client shows errors; storage quota UNVERIFIED |
| Import CSV | Preview errors surfaced; broker-specific formats not validated |

---

## Performance considerations

| Hot path | Note |
|----------|------|
| `POST /screener/run` | SQL function; depends on `financial_screener_metrics` size |
| `POST /ai/research` / copilot message | Gemini latency + token limits |
| `GET /financial/:symbol/analysis` | Yahoo fetch + cache TTL |
| News ingest | Network-bound; multiple providers sequential |

---

## Security gaps (summary)

| Gap | Severity |
|-----|----------|
| Phase 5 tables without RLS | High |
| Public calendar + ingest routes | Medium |
| Public risk evaluate | Low–medium (computation abuse) |
| Service role key on backend only | Expected; ensure never in frontend |

---

## Files likely touched for debt burn-down (reference only)

| Debt ID | Files |
|---------|-------|
| TD-P0-01 | `supabase/migrations/20261231120000_phase5_portfolio_market_intelligence.sql`, `src/db/migrationInventory.ts` |
| TD-P0-05/06 | `backend/src/docs/openapi.ts`, `routeInventory.ts`, `docs/openapi.json` |
| TD-P0-03 | `backend/src/portfolio/repositories/phase5PortfolioRepository.ts` |
| TD-P1-04 | `backend/src/app.ts` |
| TD-P1-05 | `backend/src/alerts/services/alertScheduler.ts`, `server.ts` |
| TD-P1-08 | `backend/tests/phase9AlertsNotifications.test.ts`, openapi, migrations |
| TD-P2-07 | `frontend/app/dashboard/page.tsx`, `components/layout/SiteHeader.tsx` |