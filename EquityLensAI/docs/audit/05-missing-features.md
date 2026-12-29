# Missing & Incomplete Features

**Audit date:** 2025-12-29  
Compared against: implemented routes, migrations, frontend pages, and product docs (`docs/phase*.md`, phase-5 report).

---

## Not started (no meaningful implementation)

| ID | Intended capability | Expected location | Current state |
|----|---------------------|-------------------|---------------|
| MISS-01 | User dashboard / personalized home | `/dashboard` | Static “Coming in the next phase” (`app/dashboard/page.tsx`) |
| MISS-02 | Email notification delivery | Resend / `notification_deliveries` | Env key only; no sender in `backend/src` |
| MISS-03 | Push notification delivery | preferences + deliveries schema | Channel flags only; no FCM/web push worker |
| MISS-04 | Broker statement parsers (Zerodha, etc.) | portfolio import | CSV generic import only (`ImportExportModal`) |
| MISS-05 | Mutual fund NAV provider | allocation / MF positions | `instrument_kind` column only; no NAV feed |
| MISS-06 | Licensed FII/DII + market breadth feeds | market overview | Explicitly returns `unavailable` in Phase 5 |

---

## Backend only (no or minimal UI)

| ID | Capability | API | UI gap |
|----|------------|-----|--------|
| MISS-07 | Calendar subscriptions | `GET/POST /calendar/subscriptions` | Exported in `phase5.ts`; no page |
| MISS-08 | Calendar reminders | `GET/POST /calendar/reminders` | Settings integration not built |
| MISS-09 | Calendar per-symbol ingest | `GET /calendar/events/ingest/:symbol` | Documented in copy only |
| MISS-10 | Tax lots detail | `GET /portfolios/.../tax/lots` | No component |
| MISS-11 | Import reconciliation view | `GET .../import/reconciliation` | No component |
| MISS-12 | Consolidated multi-broker holdings | `GET .../holdings/consolidated` | No component |
| MISS-13 | Admin ingestion console | `/admin/ingestion/*`, data quality | No frontend |
| MISS-14 | Screener run history browser | `GET /screener/runs` | No dedicated route |
| MISS-15 | Copilot extended analysis | `/copilot/analysis/bull-bear`, `explain`, `news`, `risk`, `peers` | No nav links |
| MISS-16 | AI screener one-shot | `POST /ai/screener` | No first-class button (interpret only) |
| MISS-17 | Instruments-first stock UI | `/instruments/*` | Legacy `/stocks` still primary in most pages |

---

## Partially implemented (needs completion)

| ID | Feature | Done | Missing |
|----|---------|------|---------|
| MISS-18 | Phase 5 durable persistence | SQL migration authored | Repo hybrid memory; several tables memory-only; migration apply UNVERIFIED locally |
| MISS-19 | Phase 5 alert types | DB migration | Evaluator not extended (`corporate_event`, `watchlist_metric`) |
| MISS-20 | Portfolio intelligence UI | Tab with XIRR/TWR/risk/tax/dividends | Brokers UI thin; no reconciliation/consolidated views |
| MISS-21 | Investment calendar | List view + filters | Subscriptions/reminders; month view is cosmetic toggles |
| MISS-22 | Indian tax estimates | FIFO engine + API | Professional disclaimer only; rules in memory seed |
| MISS-23 | Dividend tracking | Events from corp actions + API | Receipt linking incomplete vs full ledger automation |
| MISS-24 | Shareholding alerts | — | **BLOCKED** on licensed feed (per phase 5 report) |
| MISS-25 | Valuation studio | Full page + APIs | Instrument search integration; OpenAPI catalog incomplete |
| MISS-26 | Risk studio | Page + stock section | Auth optional; history charts shallow |
| MISS-27 | Copilot | Sessions, docs, quarterly | Storage backend verification; linking to research projects partial |
| MISS-28 | Financial data worker | Worker + scheduler code | Disabled unless env flags; ops runbooks |
| MISS-29 | Production auth middleware | API JWT | Next.js edge protection |
| MISS-30 | Forgot/reset password E2E | API routes | Live email + token completion UNVERIFIED |

---

## Broken or regressed (automated evidence)

| ID | Feature | Symptom |
|----|---------|---------|
| MISS-31 | OpenAPI contract | 11 undocumented portfolio routes |
| MISS-32 | Migration security audit | RLS not enabled on `dividend_events` |
| MISS-33 | Volume alert evaluator test | Locale mismatch in expected title string |

---

## Unverified (cannot confirm in this workspace)

| ID | Item | Why UNVERIFIED |
|----|------|----------------|
| MISS-34 | All 16 migrations applied on remote Supabase | No live DB credentials in workspace |
| MISS-35 | Angel One live quotes during market hours | Provider session env |
| MISS-36 | Gemini copilot in browser | `GEMINI_API_KEY` / `AI_RESEARCH_ENABLED` |
| MISS-37 | Authenticated CRUD after page refresh | Not browser-tested in this audit |
| MISS-38 | Production deployment health | No deploy logs in repo |
| MISS-39 | Document upload storage on Supabase Storage | Path fields in DB; bucket policy not audited |
| MISS-40 | `liveRlsIsolation.test.ts` against real JWT | Requires configured Supabase |

---

## Documentation vs code mismatches

| Doc claim | Code reality |
|-----------|--------------|
| Phase 15 “COMPLETE & FULLY VERIFIED” remote migration state | Local audit cannot confirm; 16 migrations on disk (not 8) |
| Redis production setup docs | No Redis dependency in backend |
| `project-implementation-report.md` stale gaps | Many items since implemented (metrics, rate limit, Docker may exist — verify individually before trusting doc) |

---

## Dependency-blocked features

| Feature | Blocker |
|---------|---------|
| Shareholding change alerts | Licensed shareholding feed |
| FII/DII flow metrics | Licensed market data |
| MF accurate performance | NAV API (AMFI/third party) |
| Email alerts | Resend (or other) integration |
| Push alerts | Mobile/web push provider |