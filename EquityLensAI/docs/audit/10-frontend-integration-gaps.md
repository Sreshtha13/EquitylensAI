# EquityLensAI — Frontend Integration Gaps

**Audit date:** 2025-12-29  
**Purpose:** Document mismatches between backend capabilities, `frontend/services/api/*` clients, and UI consumption — including mock/hardcoded data, unused endpoints, and state-handling gaps.

---

## 1. Summary

| Category | Count |
|----------|------:|
| Backend API with **no** frontend consumer | 14 |
| Frontend client exported but **never called** from UI | 6 |
| Hardcoded / curated UI data | 4 |
| Preference fields saved but not applied | 6 |
| Hooks defined but not used in components | 2 |
| Dual API paths (legacy vs canonical) | 2 surfaces |

---

## 2. Backend-only endpoints (no UI)

| ID | Backend capability | Route(s) | API module | Gap |
|----|-------------------|----------|------------|-----|
| FE-INT-001 | Tax lots detail | `GET /portfolios/:id/tax/lots` | *(no client)* | No portfolio component |
| FE-INT-002 | Import reconciliation | `GET /portfolios/:id/import/reconciliation` | *(no client)* | No UI after CSV import |
| FE-INT-003 | Consolidated holdings | `GET /portfolios/:id/holdings/consolidated` | *(no client)* | Multi-broker view missing |
| FE-INT-004 | Calendar event ingest | `GET /calendar/events/ingest/:symbol` | *(no client)* | Documented in calendar empty state only |
| FE-INT-005 | Calendar subscriptions | `GET/POST /calendar/subscriptions` | `phase5.ts` `listCalendarSubscriptions` | **Not imported** in any page |
| FE-INT-006 | Calendar reminders | `POST /calendar/reminders` | `phase5.ts` `createCalendarReminder` | **Not imported** in any page |
| FE-INT-007 | Broker create | `POST /portfolios/:id/brokers` | `phase5.ts` `createBroker` | **Not called** from UI |
| FE-INT-008 | Admin ingestion / data quality | `/admin/*` | *(no frontend module)* | No admin app |
| FE-INT-009 | Screener run history | `GET /screener/runs` | *(no client)* | No history browser route |
| FE-INT-010 | AI screener one-shot | `POST /ai/screener` | *(interpret only in UI)* | No button; only `interpret` used on screener page |
| FE-INT-011 | Copilot extended analysis | `/copilot/analysis/bull-bear`, `explain`, etc. | `phase4.ts` partial | Session chat only; no nav actions |
| FE-INT-012 | Instruments-first APIs | `/instruments/*`, `/data/freshness/*` | `instruments.ts` | Used in hooks; most pages still `/stocks/*` |
| FE-INT-013 | Readiness / metrics | `/health/ready`, `/metrics` | *(no client)* | Home uses liveness only |
| FE-INT-014 | Mutual fund NAV | *(blocked — no provider)* | — | No frontend |

---

## 3. Client functions without UI callers

Verified by repository search (`grep` across `frontend/**/*.tsx` excluding `.next`):

| Function | File | Intended UI | Actual |
|----------|------|-------------|--------|
| `listCalendarSubscriptions` | `services/api/phase5.ts` | Calendar settings | **No TSX imports** |
| `createCalendarReminder` | `services/api/phase5.ts` | Event reminders | **No TSX imports** |
| `createBroker` | `services/api/phase5.ts` | Portfolio brokers | **No TSX imports** |
| `getAlertPreferences` / `updateAlertPreferences` | `services/api/notifications.ts` | Settings toggles | Hooks exist in `useNotifications.ts` but **no TSX uses hooks** |
| `useAlertPreferences` / `useUpdateAlertPreferences` | `hooks/useNotifications.ts` | Preferences page | **Zero** component imports |

---

## 4. Issue details (integration template)

### FE-INT-005 — Calendar subscriptions API unused

| Field | Value |
|-------|-------|
| **Screen** | Investment Calendar |
| **Route** | `/calendar` |
| **Component** | `frontend/app/calendar/page.tsx`, `frontend/services/api/phase5.ts` |
| **Problem** | Users cannot subscribe to symbol/event types despite backend support. |
| **Expected** | Subscribe UI persists via `listCalendarSubscriptions` + create endpoint. |
| **Actual** | Only `listCalendarEvents({ from, to })` is called. |
| **Priority** | P1 |
| **Recommended fix** | Add authenticated panel: list subscriptions, toggle event types per symbol. |

### FE-INT-006 — Calendar reminders API unused

| Field | Value |
|-------|-------|
| **Screen** | Calendar / Settings |
| **Route** | `/calendar`, `/settings/preferences` |
| **Component** | `phase5.ts`, settings copy |
| **Problem** | Reminder creation not wired; settings references reminders indirectly. |
| **Expected** | Per-event “Remind me” calling `createCalendarReminder`. |
| **Actual** | API client only; no UI. |
| **Priority** | P1 |
| **Recommended fix** | Reminder button on event row + list upcoming reminders in settings. |

### FE-INT-007 — Broker accounts API partially integrated

| Field | Value |
|-------|-------|
| **Screen** | Portfolio intelligence |
| **Route** | `/portfolio/[portfolioId]` |
| **Component** | `PortfolioIntelligencePanel.tsx` |
| **Problem** | Read-only broker count; create API orphaned. |
| **Expected** | `listBrokers` + `createBroker` CRUD UI. |
| **Actual** | `listBrokers` in `useQuery`; `createBroker` never called. |
| **Priority** | P2 |
| **Recommended fix** | Add broker management modal on intelligence tab. |

### FE-INT-010 — AI screener run endpoint not exposed

| Field | Value |
|-------|-------|
| **Screen** | Stock screener |
| **Route** | `/screener` |
| **Component** | `app/screener/page.tsx` |
| **Problem** | Two AI paths on backend; UI uses interpret-to-filters only. |
| **Expected** | Optional “AI run” for users who want direct NL → results without manual filter review. |
| **Actual** | `POST /ai/screener/interpret` only. |
| **Priority** | P3 |
| **Recommended fix** | Add advanced toggle calling `POST /ai/screener` if product wants parity. |

### FE-INT-011 — Copilot analysis routes disconnected

| Field | Value |
|-------|-------|
| **Screen** | Copilot |
| **Route** | `/copilot` |
| **Component** | `app/copilot/page.tsx`, `services/api/phase4.ts` |
| **Problem** | Bull/bear, explain, dedicated news/risk/peers analysis endpoints not linked from UI. |
| **Expected** | Sidebar actions or message shortcuts invoking typed analysis endpoints. |
| **Actual** | Generic `sendCopilotMessage` + separate public fetches for snapshot sidebar. |
| **Priority** | P2 |
| **Recommended fix** | Map follow-up chips to specific endpoints where appropriate. |

### FE-INT-012 — Legacy stocks API vs canonical instruments

| Field | Value |
|-------|-------|
| **Screen** | Stock detail, market search |
| **Route** | `/stocks/...`, `/market` |
| **Component** | `useStockQuote` vs `useCanonicalInstrument` |
| **Problem** | Dual quote paths; canonical used when `instrumentId` resolves, else legacy fallback. |
| **Expected** | Single instrument ID pipeline across app. |
| **Actual** | Hybrid in `stocks/[exchange]/[symbol]/page.tsx`. |
| **Priority** | P2 |
| **Recommended fix** | Migrate `InstrumentSearch` and quotes to `/instruments` when parity confirmed. |

### FE-INT-PREF — User preferences not consumed app-wide

| Field | Value |
|-------|-------|
| **Screen** | Global |
| **Route** | All |
| **Component** | `AuthProvider`, `settings/preferences/page.tsx` |
| **Problem** | PATCH succeeds but UI ignores stored prefs. |
| **Expected** | `preferredCurrency`, `preferredPeriod`, `defaultExchange`, `tableDensity`, `theme`, `defaultLandingPage` affect formatting and defaults. |
| **Actual** | Only written on settings save. |
| **Priority** | P1 |
| **Recommended fix** | `PreferencesProvider` reading `useAuth().preferences`; login redirect to `defaultLandingPage`. |

---

## 5. Hardcoded / non-API data sources

| ID | Screen | Route | Source | Risk |
|----|--------|-------|--------|------|
| FE-HC-001 | Stock index featured grid | `/stocks` | Array in `stocks/page.tsx` | Stale marketing list |
| FE-HC-002 | Market default symbol | `/market` | `useState({ symbol: 'RELIANCE' })` | Ignores user `defaultExchange` |
| FE-HC-003 | Copilot / risk / valuation defaults | `/copilot`, `/risk`, `/valuation` | Query default `RELIANCE`/`NSE` | Same |
| FE-HC-004 | Settings notification channels | `/settings/preferences` | Static Enabled/Disabled spans | Implies integration that does not exist |

---

## 6. Loading, empty, and error integration gaps

| Screen | Route | Loading | Empty | Error | Gap |
|--------|-------|---------|-------|-------|-----|
| Risk studio | `/risk` | Missing skeleton | No empty copy for zero flags | Banner only | **FE-UX-021** |
| Valuation studio | `/valuation` | Partial | N/A | Single `error` string | No retry per section |
| Calendar | `/calendar` | Text only | Good | Good | Month view same data as list |
| Portfolio intelligence | `/portfolio/...` | Implicit (…) | XIRR message from API | Silent fail on queries | No `isError` UI on panel |
| Research templates | `/research/templates` | Yes | Yes | Retry | Auth only — OK |
| Dashboard | `/dashboard` | N/A | Placeholder | N/A | **Non-functional** |

### FE-INT-020 — Portfolio intelligence queries omit error UI

| Field | Value |
|-------|-------|
| **Screen** | Portfolio intelligence |
| **Route** | `/portfolio/[portfolioId]` (tab intelligence) |
| **Component** | `PortfolioIntelligencePanel.tsx` |
| **Problem** | Failed XIRR/tax API shows em dash without explanation. |
| **Expected** | Per-card error or retry consistent with holdings table. |
| **Actual** | `useQuery` without `isError` rendering. |
| **Priority** | P2 |
| **Recommended fix** | Surface `error.message` and retry button on failed queries. |

---

## 7. Auth integration gaps

| Flow | API auth | UI gate | Gap |
|------|----------|---------|-----|
| Save screener | JWT | Modal when unauth | OK |
| Save comparison | JWT | Modal | OK |
| Valuation models | JWT | Create disabled | OK |
| Copilot sessions | JWT | Banner + disabled buttons | OK |
| Risk evaluate | Public | No gate | By design |
| Calendar events | Public | No gate | Subscriptions would need auth when built |
| Register redirect | N/A | N/A | Does not mirror login **FE-REG-001** |

---

## 8. Data consistency across screens

| Topic | Observation | Priority |
|-------|-------------|----------|
| Company identifier | Risk uses `EXCHANGE:SYMBOL`; valuation uses symbol + exchange fields; copilot uses separate columns — must stay aligned when deep linking | P2 |
| Financial period | Stock page period toggle does not read `preferredPeriod` from user prefs | P1 |
| Quote source | Market `QuoteCard` uses legacy quote hook; stock page prefers canonical — prices may differ if providers diverge | P2 |
| Currency display | Portfolio uses `en-IN`; compare metrics mixed; US stocks use `$` heuristic | P2 |

---

## 9. External provider dependencies (frontend impact)

All integrated screens ultimately depend on backend providers. Frontend cannot surface data when API returns errors; handling is generally present (`Quote Unavailable`, `MissingDataMessage`). Exceptions:

- **Gemini-disabled:** AI panels show errors from API; copilot/quarterly buttons fail with message — OK.
- **Supabase auth down:** Login/register show `ApiClientError` — OK.
- **Angel/Yahoo down:** Market and stock quotes show error cards — OK.

**UNVERIFIED in this workspace:** live provider credentials, Gemini key, authenticated persistence after refresh.

---

## 10. OpenAPI / contract drift affecting frontend

From [01-complete-repository-audit.md](./01-complete-repository-audit.md):

- Phase 5 portfolio routes (11) missing from OpenAPI — frontend `phase5.ts` still calls them; breakage risk on contract-first clients only.
- Calendar routes missing from `routeInventory.ts` — does not block UI but documents drift.

---

## 11. Recommended integration sequence

| Order | Item | Rationale |
|------:|------|-----------|
| 1 | Wire alert preferences hooks to settings (**FE-INT-PREF**, **FE-PREF-003**) | APIs + hooks already exist |
| 2 | Apply user preferences globally (**FE-INT-PREF**) | Unlocks currency/period consistency |
| 3 | Calendar subscriptions + reminders (**FE-INT-005/006**) | Phase 5 user-facing value |
| 4 | Portfolio tax lots / reconciliation (**FE-INT-001–003**) | Completes ledger story |
| 5 | Instruments migration (**FE-INT-012**) | Reduces dual-quote bugs |
| 6 | Admin UI (**FE-INT-008**) | Ops; separate from retail UX |

---

## 12. Cross-reference

- Screen-level narratives: [07-frontend-functionality-audit.md](./07-frontend-functionality-audit.md)
- Route inventory: [08-frontend-screen-inventory.md](./08-frontend-screen-inventory.md)
- UX issues: [09-ui-ux-issues.md](./09-ui-ux-issues.md)