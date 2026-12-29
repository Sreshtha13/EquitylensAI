# EquityLensAI — Complete Repository Audit

**Audit date:** 2025-12-29 (IST)  
**Scope:** `F:\EquitylensAI\EquityLensAI` monorepo (`backend`, `frontend`, `packages/shared`, `supabase/migrations`, `docs`)  
**Mode:** Read-only — no application source modified during this audit  
**Deployment evidence:** None in-repo for live production; statuses below are **code + local test** evidence unless marked UNVERIFIED.

---

## 1. Repository topology

| Package | Role | Key paths |
|---------|------|-----------|
| `backend/` | Express API (`/api/v1`), jobs, providers | `src/routes/*`, `src/market/`, `src/modules/financial-data/`, `src/portfolio/`, `tests/` |
| `frontend/` | Next.js 15 App Router | `app/**/page.tsx` (34 routes), `components/`, `services/api/`, `hooks/` |
| `packages/shared/` | Shared types & API contracts | `src/domain.ts`, `src/api.ts` |
| `supabase/migrations/` | 16 versioned SQL migrations | `20261020213000` … `20261231120000` |

**Stack:** Node/TypeScript, Vitest (backend only), Supabase PostgREST + Auth, in-memory caches (`MemoryCache`), optional financial-data worker (`setInterval` polling). **No Redis** in `backend/package.json`. **No Prisma** in active use (SQL migrations only).

---

## 2. Implementation maturity by product area

| Area | Backend | DB migrations | Frontend | Automated tests | Overall status |
|------|---------|---------------|----------|-----------------|----------------|
| Health / metrics / OpenAPI | IMPLEMENTED | N/A | Partial (`ApiStatus`) | `health.test.ts`, `docs.test.ts` | **TESTED** (not production-verified) |
| Auth & user profile | IMPLEMENTED | `20261021200000` | Login/register/settings | `phase6AuthWatchlists.test.ts`, `authLifecycle.test.ts` | **TESTED** (503 without Supabase in non-test) |
| Watchlists & favorites | IMPLEMENTED | same | Full CRUD UI | phase6 + `securityCrossUser.test.ts` | **TESTED** |
| Market quotes & history | IMPLEMENTED | `20261028200000`, financial-data | Market, stock detail, home | `marketRoutes.test.ts`, `stockDetail.test.ts` | **PARTIAL** (provider/env dependent) |
| Canonical instruments API | IMPLEMENTED | financial-data foundation | Hooks on stock page | `instrumentsRoutes.test.ts` | **PARTIAL** (parallel to legacy `/stocks`) |
| Financial analysis | IMPLEMENTED | screener metrics | Stock + research + compare | `financialRoutes.test.ts`, calculators | **TESTED** (Yahoo upstream) |
| Screener | IMPLEMENTED | `20261020213000`, phase3 filters | `/screener`, saved | `phase11Screener.test.ts`, `screener.test.ts` | **TESTED** |
| Compare & peers | IMPLEMENTED | `20261026200000` | `/compare`, saved | `phase12Compare.test.ts` | **TESTED** |
| AI research (one-shot) | IMPLEMENTED | N/A | Research panel | `aiResearch.test.ts`, phase18 | **PARTIAL** (Gemini key) |
| Research workbench | IMPLEMENTED | `20261027200000` | Full UI | `phase13Research.test.ts` | **TESTED** (memory fallback in test; DB when migrated) |
| News & announcements | IMPLEMENTED | `20261022200000` | `/news`, stock tabs | `phase8News.test.ts` | **TESTED** |
| Alerts & notifications | IMPLEMENTED | `20261023200000` | `/alerts`, `/notifications` | `phase9AlertsNotifications.test.ts` (1 failing case) | **PARTIAL** |
| Portfolio core (ledger) | IMPLEMENTED | `20261024200000` | `/portfolio` | `phase10Portfolio.test.ts` | **TESTED** |
| Phase 4 — Copilot / risk / valuation | IMPLEMENTED | `20261230120000` | `/copilot`, `/risk`, `/valuation`, stock sections | `phase4RiskAndCopilot.test.ts`, `phase4Valuation.test.ts` | **PARTIAL** (memory/DB hybrid; Gemini) |
| Phase 5 — Portfolio intelligence & calendar | PARTIAL | `20261231120000` | Intelligence panel, `/calendar` | `phase5PortfolioIntelligence.test.ts` (unit-only) | **PARTIAL** |
| Phase 2 — Ingestion jobs & admin | IMPLEMENTED | multiple 20261228* | No dedicated admin UI | `financialDataJobs.test.ts`, admin routes | **PARTIAL** (worker off by default) |
| Dashboard | NOT_STARTED | N/A | Placeholder page | None | **UI_ONLY** (stub copy) |
| Email / push delivery | CONFIG only | notification_deliveries | N/A | None for Resend | **NOT_STARTED** / **BLOCKED** (no Resend usage in `src/`) |

---

## 3. Verification performed in this audit

| Activity | Result |
|----------|--------|
| Enumerated 34 frontend `page.tsx` routes and 25 backend route modules | Complete |
| Mapped `frontend/services/api/*.ts` (18 modules) to HTTP paths | Complete |
| Listed 16 SQL migrations and cross-checked RLS inventory test | **1 failure:** `dividend_events` (and related public-read tables) without RLS enable in phase5 SQL |
| Backend test suite `npm test` (2025-12-29) | **367 tests:** 364 pass, **3 fail** (see §5) |
| Frontend automated tests | **0** test files |
| Live Supabase / Angel / production deploy | **UNVERIFIED** in this workspace (`docs/phase4-limitations.md` notes missing local `.env`) |

---

## 4. Architecture summary

```mermaid
flowchart TB
  subgraph client [Frontend Next.js]
    Pages[34 App Router pages]
    ApiLayer[services/api + hooks]
  end
  subgraph api [Backend Express]
    V1["/api/v1/* routers"]
    Jobs[Alert scheduler + optional financial-data worker]
    Providers[Angel / Yahoo / News / Gemini]
  end
  subgraph data [Persistence]
    PG[(Supabase PostgreSQL)]
    Mem[Test memory + phase5 hybrid store]
    Cache[In-memory quote/financial cache]
  end
  Pages --> ApiLayer --> V1
  V1 --> PG
  V1 --> Mem
  V1 --> Providers
  Providers --> Cache
  Jobs --> V1
```

**Auth model:** Supabase JWT validated in `requireAuth`; frontend uses client-side session in `AuthProvider` — **no `middleware.ts`**. API remains authoritative (401/403).

**Data model drift:** Legacy symbol-centric `/api/v1/stocks/*` coexists with canonical `/api/v1/instruments/*` and `/api/v1/data/freshness/*`.

---

## 5. Broken or failing verification (evidence)

| ID | Symptom | Evidence | Impact |
|----|---------|----------|--------|
| BRK-001 | OpenAPI contract test fails | `apiContract.test.ts` — 11 undocumented Phase 5 portfolio routes | Docs/contract drift; `routeInventory.ts` omits `calendarRoutes.ts` entirely |
| BRK-002 | Migration RLS inventory fails | `migrationInventory.test.ts` — `pdividend_events` missing `enable row level security` | Security gap if migration applied as-is |
| BRK-003 | Volume alert title assertion | `phase9AlertsNotifications.test.ts` — expects `500,000`, received Indian grouping `5,00,000` | Test/locale bug; evaluator may still work |

---

## 6. Cross-cutting risks (P0–P1)

1. **Persistence fallback:** Many repositories write to in-process memory when PostgREST fails or in test; `phase5PortfolioRepository` **always** mirrors to `memoryPhase5Store` and several entities are memory-only (subscriptions, reminders, tax rules seed).
2. **Dual router mount:** `app.ts` mounts `v1Router` at both `/api/v1` and `/` (duplicate URL trees).
3. **Security:** Calendar `GET /calendar/events` and ingest routes are **public**; Phase 5 tables `dividend_events`, `tax_rule_versions`, `investment_events` lack RLS in migration SQL.
4. **Operational:** `ALERT_SCHEDULER_ENABLED` in `.env.example` is **not read** by code; scheduler always starts outside `NODE_ENV=test`.
5. **Data quality:** Compare/financial paths documented as showing extreme multiples for some symbols (prior `P0_FRONTEND_ROUTE_AUDIT.md`); requires upstream/normalization review.
6. **Freshness UX:** Quotes labeled “Live” when observations are stale (session-closed timestamps).

---

## 7. Documentation lineage

This audit supersedes narrative completion claims where they disagree with code (e.g. `docs/phase-15-repository-audit.md` remote migration state cannot be re-verified here). Prior audit artifacts under `docs/audit/P0_*` and `docs/phase-2/01-repository-audit.md` remain useful regression anchors.

---

## 8. Related audit deliverables

| Document | Contents |
|----------|----------|
| [02-feature-inventory.md](./02-feature-inventory.md) | Feature IDs, statuses, tests |
| [03-frontend-backend-mapping.md](./03-frontend-backend-mapping.md) | Per-screen API wiring |
| [04-technical-debt.md](./04-technical-debt.md) | Debt register |
| [05-missing-features.md](./05-missing-features.md) | Gaps vs intended product |
| [06-prioritized-implementation-backlog.md](./06-prioritized-implementation-backlog.md) | P0–P3 sequence |

---

## 9. Audit metrics (summary)

| Metric | Count |
|--------|------:|
| Features inventoried | 108 |
| IMPLEMENTED or TESTED (backend path exists + tests or UAT) | 62 |
| PARTIAL | 32 |
| UI_ONLY / NOT_STARTED / BLOCKED | 9 |
| Broken (failing automated check or contract) | 3 |
| Missing (no meaningful implementation) | 6 (see [05-missing-features.md](./05-missing-features.md)) |
| Features without automated tests | 46 (incl. all 34 frontend routes) |
| Features with external provider dependency | 41 |
| Backend tests passing / total (2025-12-29) | 364 / 367 |

*See [06-prioritized-implementation-backlog.md](./06-prioritized-implementation-backlog.md) for recommended fix order and target files.*