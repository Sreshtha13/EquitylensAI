# EquityLensAI — Technical Debt

**Date:** 2026-12-29  
**Constraint:** Findings only. No code was changed in this audit.

---

## 1. Duplicate implementations

| Duplicate | Locations | Risk |
|---|---|---|
| Instrument identity | `market/instruments/repository.ts` + `market_instruments` vs `canonicalInstrumentRepository` + `instruments`/`instrument_listings` | Divergent search/quote identity |
| Daily history | `observationRepository` / `market_daily_observations` vs `canonicalMarketObservationRepository` / `market_observations` | Two histories, no FK between series |
| Quote/history HTTP | `/stocks/:symbol/*` and `/instruments/:id/*` | Frontend uses both on stock detail |
| News ingest | `news/jobs/ingestionJob.ts` vs worker `NEWS_SYNC` / `ANNOUNCEMENT_SYNC` | Two pipelines; default boot starts neither on a schedule |
| Corporate events | `corporate_announcements` feed vs `corporate_actions` vs `dividend_events` vs `investment_events` | Overlapping event models |
| API v1 mount | `app.use('/api/v1', v1Router)` and `app.use(v1Router)` | Duplicate surface; clients use `/api/v1` |
| Docs vs code cache | Redis production docs vs memory `CacheManager` | Operators may assume L2 exists |

Do not add a third instrument or OHLCV store. Cut over by extending the existing canonical module.

---

## 2. Legacy code still on active paths

- Stock search, market page, and quote fallback still use `/stocks/*`.
- Financial UI still uses Yahoo + in-memory financial cache (`docs/phase4-limitations.md`).
- `unimplementedProvider.ts` remains as a 501 market provider stub.
- README and `docs/architecture.md` still describe early-phase placeholders / future market data.
- `.env.example` still lists `SUPABASE_ANON_KEY` and `JWT_SECRET`, unused by `backend/src`.
- SMTP comments in env examples; runtime parses unused `RESEND_*`.

---

## 3. Dead or unwired code

| Item | Path |
|---|---|
| Shareholding ingest handler | `backend/src/modules/financial-data/ingestion/shareholding.service.ts` — not in worker `HANDLERS` |
| Redis branch | `backend/src/market/cache/cacheManager.ts` |
| Resend config | `backend/src/config/env.ts` only |
| `ALERT_SCHEDULER_*` | `.env.example`, `docker-compose.yml`, `render.yaml`; not in `env.ts` or `server.ts` |
| `notification_deliveries` writers | Table exists; no backend writer found |
| Research `peers`/`news` tabs | Type union only in `frontend/app/research/[researchId]/page.tsx` |
| Phase 5 calendar client helpers | `listCalendarSubscriptions`, `createCalendarReminder` unused by pages |
| `memoryCopilotStore` re-export | `copilotRoutes.ts` test hook |

---

## 4. Inconsistent data models

- Exchange+symbol keys vs UUID `instrument_id`.
- `companyId` formats: `NSE:RELIANCE` on risk/valuation vs path `/stocks/NSE/RELIANCE`.
- Calendar company links use lowercase exchange; stock page uppercases.
- Alert types in DB/shared include `corporate_event` and `watchlist_metric`; UI create modal does not.
- Preferences `theme` / `tableDensity` / `defaultLandingPage` stored, unused by layout.
- Tax figures labeled preliminary in Phase 5 docs; UI must keep that honesty.

---

## 5. Inconsistent API contracts

- OpenAPI missing 11 Phase 5 portfolio routes (`apiContract.test.ts` fail).
- Calendar routes omitted from `routeInventory.ts` and OpenAPI.
- `docs/phase9-alerts-notifications.md` cites `GET /api/v1/alerts/status`; live path is `/alerts/scheduler-status`.
- `GET /api/v1/` catalog in `routes/index.ts` omits instruments, data, admin, calendar.
- Risk `companyId` parsing accepts `:`, `.`, or bare symbol; valuation parsing differs (`split(':').reverse()`).
- Watchlist reorder lacks body schema; broker create lacks Zod; calendar POST bodies lack Zod; admin EOD body unvalidated.
- Financial routes validate in controller, not `validate()` middleware.

---

## 6. Missing or defective migrations / inventory

| Issue | Evidence |
|---|---|
| Phase 5 RLS not enabled | `dividend_events`, `investment_events`, `tax_rule_versions` have `CREATE POLICY` without `ENABLE ROW LEVEL SECURITY`; `alert_execution_runs` has neither RLS nor grants |
| Inventory constants stale | `PRIVATE_TABLES` / `PUBLIC_READ_TABLES` omit Phase 5 tables |
| `migrationInventory.test.ts` | Currently fails on `dividend_events` |
| Hardening migration apply | P1 reports: authored, not applied; still **UNVERIFIED** |
| Migrations 11–16 apply | **UNVERIFIED** on any environment in this audit |
| Phase 5 grants | No `GRANT` block in `20261231120000_*.sql` |
| `user_id` without `auth.users` FK | Several Phase 5 tables |
| Broker RLS | Checks `user_id` only, not portfolio ownership |
| Valuation child policies | Check `user_id`, not parent model ownership |

---

## 7. Security and authorization gaps

| Gap | Severity | Evidence |
|---|---|---|
| `/admin/*` any authenticated user | P0 | `adminRoutes.ts` |
| `POST /alerts/evaluate` evaluates all users | P0 | `alertsController.evaluateAlerts` |
| `POST /stocks/ingest`, `POST /news/ingest` any user | P0 | route files |
| Public ingest status | P1 | `GET /stocks/ingest/status`, `GET /news/status` |
| Unauthenticated calendar ingest GET | P0 | `calendarRoutes.ts` |
| Public risk evaluate POST | P1 | `riskRoutes.ts` |
| Service-role bypass of RLS | P0 architectural | `postgrest.ts` |
| Live JWT RLS unproven | P0 | `liveRlsIsolation.test.ts` skip |
| Client-only page gates | P1 | no Next middleware |
| Tokens in localStorage | P1 | XSS exposure |
| Helmet CSP `unsafe-eval` | P2 | Scalar docs |
| CORS allows `*.onrender.com` / `*.vercel.app` | P2 | `app.ts` |

Application-layer isolation tests exist (`securityCrossUser.test.ts`) and currently pass. That does not replace RLS for direct Supabase clients.

---

## 8. Missing validation and error handling

- Private list reads that return empty on DB failure: `alertRepository.listRules` (`if (!ok) return { rules: [], total: 0 }`).
- Phase 5 `listBrokers` falls back to process memory when PostgREST fails.
- Compare page swallows benchmark/history errors.
- Portfolio intelligence panel lacks query error UI.
- Risk page lacks loading UI.
- `users/me/watchlist-news` query unvalidated at route.
- Notification id params lack UUID schema.
- Calendar list parses `limit` with `parseInt` without NaN guard.

---

## 9. Incomplete background processing

| Job | Reality |
|---|---|
| Alert scheduler | Hardcoded 60s; cannot disable via documented env |
| News ingest | Manual POST or optional worker schedule (default off) |
| EOD batch | Admin/worker; not on default boot |
| Stock master / CA schedules | Env intervals default 0 |
| Reminder delivery | Table exists; no delivery worker found |
| Alert execution runs | Table in Phase 5; RLS missing |
| Multi-instance alerts | In-memory `isEvaluating`; jobs use SKIP LOCKED only for ingestion queue |
| Shareholding job | Unwired |

---

## 10. Performance bottlenecks

- In-memory cache only; no shared L2 across replicas.
- Stock quote refetch every 15s per open detail page.
- Instrument disk cache + optional PG sync; 5000-row historical limits noted in earlier audits — **UNVERIFIED** re-measure this pass.
- Screener depends on pre-ingested `financial_screener_metrics`.
- Gemini calls are synchronous request/response with rate limits.
- Dual quote fetch possible during canonical resolve.
- `npm audit` during earlier local install reported dependency vulnerabilities — not re-triaged in this audit.

---

## 11. Missing automated tests

- Frontend: 0 tests, no test script.
- No Playwright/Cypress.
- `financialRoutes.test.ts` does not cover segments or valuation-history.
- Phase 5 portfolio HTTP routes lack dedicated route tests (engine unit tests exist).
- Calendar routes untested.
- Admin authz untested as a role boundary (there is no role).
- `liveRlsIsolation.test.ts` does not execute isolation writes.
- CI does not run frontend tests (none exist).
- Current CI-equivalent backend run is **red** (2 failures).

---

## 12. Documentation debt

- README stops at Phase 10 narrative; Phases 2b/3 filters/4/5 incomplete.
- `docs/architecture.md` stale.
- Phase 2 tracker still lists many `NOT_STARTED` items that later commits implemented.
- Phase 2 completion report still says “Not started”.
- AC-018 verification doc claims full Vitest green; current run fails.
- `docs/phase4-limitations.md` says workspace has no `backend/.env`; local env presence was not re-certified here and must not be assumed.
- Prior P0 frontend route audit listed ~30 pages; repo now has 35.

---

## 13. Persistence honesty vs silent degradation

Market/financial paths generally refuse to fabricate prices or ratios. Separate debt: some **private** repositories convert storage failure into empty success or memory fallback. That can hide outages and, outside test, must not become a second source of truth.
