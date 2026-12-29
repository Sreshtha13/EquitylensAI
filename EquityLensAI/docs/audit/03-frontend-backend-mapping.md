# EquityLensAI — Frontend / Backend Mapping

**Date:** 2026-12-29  
**Client:** `frontend/services/api/client.ts` → `NEXT_PUBLIC_API_URL` + `/api/v1/...`  
**Auth gate:** client-only (`AuthProvider`, localStorage). No `frontend/middleware.ts`.  
**API enforcement:** Express `requireAuth` on private routers.

Every listed frontend client function exists in `frontend/services/api/`. Compatibility notes below are from source, not live browser runs. Browser E2E is **UNVERIFIED**.

---

## Cross-cutting

| Topic | Finding |
|---|---|
| Hardcoded market numbers | Not used. Default tickers (RELIANCE, TCS/INFY) are navigation seeds. |
| Honest unavailability | Shareholding, segments, breadth, FII/DII, consensus EPS. |
| Disconnected UI | Dashboard placeholder; calendar subscriptions/reminders; settings alert badges; research peers/news tabs; preference application. |
| Loading/error | Most list pages have them. Gaps: `/risk` (no loading), portfolio intelligence (`…` / `—`), compare benchmark/history failures swallowed. |
| Empty states | Present on news, announcements, calendar, watchlists, portfolios. Calendar empty state exposes an ingest API path. |
| Navigation | `/dashboard` unlinked. `/compare/saved` only from Compare page. Header is dense on desktop. |

---

## Screen map

### `/` Home

| Item | Detail |
|---|---|
| APIs | `GET /api/v1/health`, `GET /api/v1/market/overview`, `GET /api/v1/market/providers` |
| Endpoints exist | Yes |
| Compatibility | `ApiStatus`, `MarketOverviewBar` |
| Mock data | Marketing copy only |
| States | Health pending/error/success; overview loading/error |
| Issues | Hero copy still Phase 2-centric |

### `/dashboard`

| Item | Detail |
|---|---|
| APIs | None |
| Status | **UI_ONLY placeholder** — “Coming in the next phase.” |
| Nav | Not linked |

### `/market`

| Item | Detail |
|---|---|
| APIs | overview, providers, `GET /stocks/search`, quote, history; favorites if signed in |
| Endpoints exist | Yes |
| Hardcoded | Default symbol RELIANCE/NSE |
| Filters | Market switcher wired |
| Unavailable | Breadth/institutional notes from API |
| States | Loading/error present |

### `/stocks`

| Item | Detail |
|---|---|
| APIs | `GET /stocks/search` |
| Hardcoded | Featured bluechip shortcut list (navigation only) |
| Issues | Does not use canonical `/instruments` search |

### `/stocks/[exchange]/[symbol]`

| Section | APIs |
|---|---|
| Resolve | `GET /stocks/:symbol/resolve` |
| Canonical | `GET /instruments?q=&exchange=`, `GET /data/freshness/:id`, `GET /instruments/:id/quote` |
| Fallback quote | `GET /stocks/:symbol/quote` if no canonical id |
| Profile / performance / history | `/stocks/:symbol/profile`, `/performance`, `/history` |
| Financials | `/financial/:symbol/analysis`, `/segments`, `/valuation-history` |
| Shareholding / CA | `/stocks/:symbol/shareholding`, `/corporate-actions` |
| News | `/stocks/:symbol/news`, `/announcements` |
| Risk / AI | `/risk/company/:exchange:symbol`, `POST /ai/research` |

| Item | Detail |
|---|---|
| Endpoints exist | Yes |
| Compatibility | Canonical quote remapped into `NormalizedQuote` in page |
| Loading/error/empty | Per-tab skeletons, `MissingDataMessage`, 404 on resolve failure |
| Buttons | Favorite/watchlist/alert redirect to login when signed out |
| Issues | Dual quote path; 15s refetch |

### `/calendar`

| Item | Detail |
|---|---|
| APIs used | `GET /calendar/events?from=&to=` |
| APIs unused | `listCalendarSubscriptions`, `createCalendarReminder` in `phase5.ts` |
| Endpoints exist | Yes, including unauthenticated `GET /calendar/events/ingest/:symbol` |
| Filters | Month prev/next; list/month toggle work |
| Empty state | Tells user to call ingest API |
| Copy bug | Says subscriptions/reminders are managed from Settings; Settings has no such UI |
| Auth | Events public |

### `/news`, `/announcements`, `/announcements/[id]`

| Item | Detail |
|---|---|
| APIs | `GET /news`, `GET /announcements`, detail, summarize |
| Filters | Category / exchange wired |
| States | Loading/error/empty present |
| Compatibility | `news.ts` client |

### `/screener`, `/screener/saved`

| Item | Detail |
|---|---|
| APIs | metrics, templates, interpret, `POST /screener/run`, saved CRUD, favorites |
| Query params | `savedId`, `autoRun`, **`sector`, `industry`** (applied in `useEffect`) |
| Default filter | `roe > 15` |
| Auth | Run is public (rate-limited); save/saved page gated |
| States | Catalog error, execution error, empty results |

### `/compare`, `/compare/saved`

| Item | Detail |
|---|---|
| APIs | `POST /compare`, peers, benchmarks, history, AI analysis, saved CRUD |
| Defaults | TCS + INFY if no `?symbols=` |
| Save Set | Opens modal without login check; API fails if signed out |
| Similar companies | Links to `/screener?sector=&industry=` — screener **does** consume these params |
| Saved Sets | Page exists; not in `SiteHeader` |
| Errors | Compare errors shown; benchmark/history failures can become null silently |

### `/research`, `/research/templates`, `/research/[researchId]`, report page

| Item | Detail |
|---|---|
| APIs | Full `/research*` plus quick lookup financials + `POST /ai/research` |
| Auth | Workbench gated; quick lookup public |
| Incomplete | `WorkspaceTab` includes `peers` and `news` but no tab buttons or panels |
| Default | Quick lookup RELIANCE; initial name can briefly show “Reliance Industries Limited” |
| States | Auth/loading/error on list and editor |

### `/copilot`

| Item | Detail |
|---|---|
| APIs | sessions, messages, documents, quarterly; supporting financial/news/peers/risk |
| Auth | Sessions require login; logged-out users get one-shot `AiResearchPanel` |
| Default | RELIANCE/NSE |
| Issues | Delete session control rendered without auth disable; New session disabled when logged out |
| States | Error string; session load |

### `/risk`

| Item | Detail |
|---|---|
| APIs | `GET /risk/company/:id/summary` via `getRiskSummary`; Re-evaluate `POST .../evaluate` then summary |
| Auth | Public |
| Default | RELIANCE/NSE query params |
| Honesty | Shareholding/pledge unavailable copy |
| States | Error line; **no loading indicator**; empty flags if summary null |

### `/valuation`

| Item | Detail |
|---|---|
| APIs | financial-inputs (public), models CRUD/calculate/sensitivity/scenarios/peers (auth) |
| Auth | Save disabled when logged out |
| Hardcoded | Default RELIANCE; assumption defaults; “Forward consensus EPS: unavailable” |
| States | Present for inputs/models |

### `/portfolio`, `/portfolio/[portfolioId]`

| Item | Detail |
|---|---|
| Auth | Required; redirect to login |
| APIs | Full portfolio client + Phase 5 xirr/twr/risk/tax/dividends/brokers |
| Intelligence panel | Queries Phase 5; TWR range state never changes from `1Y`; limited loading/error |
| Import/export | Modal uses raw `fetch` for files |
| States | Overview/detail loading; not-found on detail |

### `/watchlists`, `/watchlists/[watchlistId]`

| Item | Detail |
|---|---|
| Auth | Required |
| APIs | watchlists, search, favorites, watchlist news |
| States | Loading/error/empty implemented |

### `/favorites`, `/alerts`, `/notifications`

| Item | Detail |
|---|---|
| Auth | Required |
| APIs | favorites, alerts (incl. preview/evaluate), notifications |
| Filters | Alerts by type; notifications unread/category |
| Issues | Favorites login CTA omits `?redirect=`; evaluate triggers global backend job |
| Alert types UI | Create modal: price, %, volume, financial, announcement, news only |

### Auth pages

| Page | APIs | Issues |
|---|---|---|
| `/login` | login, session | Safe `?redirect=` (default `/watchlists`) |
| `/register` | register | Always `/watchlists`; ignores redirect |
| `/forgot-password` | forgot-password | Form complete |
| `/reset-password` | reset-password | Token from hash/query |

### Settings

| Page | APIs | Issues |
|---|---|---|
| `/settings/profile` | `PATCH /users/me` | Login CTA without redirect |
| `/settings/preferences` | `PATCH /users/me/preferences` | Theme/landing/density saved, never applied; alert section is static badges, does not call `/notifications/preferences` |
| `/settings/security` | `DELETE /users/me` | Password change via forgot-password only |

---

## API client inventory vs backend

| Client module | Backend mount | Notes |
|---|---|---|
| `auth.ts` | `/auth`, `/users` | Complete for implemented auth |
| `stocks.ts` | `/stocks` | Legacy symbol APIs |
| `instruments.ts` | `/instruments`, `/data` | Canonical + freshness |
| `market.ts` | `/market`, quotes/history | Used by market/stock |
| `financial.ts` | `/financial` | Includes segments |
| `screener.ts` | `/screener`, `/ai/screener` | |
| `compare.ts` | `/compare`, `/ai/comparison-analysis` | |
| `research.ts` | `/research`, `/ai/research` | Raw fetch for export |
| `phase4.ts` | `/copilot`, `/risk`, `/valuation` | Multipart upload raw fetch |
| `phase5.ts` | portfolio intelligence + calendar | Subscriptions/reminders unused by pages |
| `portfolio.ts` | `/portfolios` | Phase 10 |
| `watchlists.ts` | `/watchlists` | |
| `favorites.ts` | `/favorites` | |
| `alerts.ts` | `/alerts` | |
| `notifications.ts` | `/notifications` | Settings page does not use preference helpers |
| `news.ts` | `/news`, `/announcements` | |
| `health.ts` | `/health` | |

### Backend routes with no first-class UI

- `/api/v1/admin/*`
- `/api/v1/stocks/ingest*`
- `/api/v1/news/ingest`, `/news/status`
- `/api/v1/instruments/:id/ingest/historical-prices`
- `/api/v1/calendar/events/ingest/:symbol`
- `/api/v1/calendar/subscriptions`, `/reminders`
- `/api/v1/portfolios/:id/holdings/consolidated`
- `/api/v1/portfolios/:id/import/reconciliation`
- `/api/v1/portfolios/:id/tax/lots` (panel uses capital-gains, not lots UI)
- `/api/v1/financial/cache-stats`
- `/api/v1/metrics`
- Several copilot analysis products beyond quarterly

### Contract / inventory gaps affecting mapping

- `apiContract.test.ts` currently fails: 11 Phase 5 portfolio routes missing from OpenAPI.
- `calendarRoutes.ts` is **not** listed in `backend/src/docs/routeInventory.ts` `ROUTER_MOUNTS`, and OpenAPI has **no** `/api/v1/calendar` paths. Calendar can drift without failing the contract test.

---

## Request/response compatibility

No systematic frontend/backend field mismatch was found for the primary screens: clients import `@equitylensai/shared` types, and backend controllers return the standard `{ success, data }` envelope via `sendSuccess`. Residual risks:

- Canonical quote is adapted ad hoc on the stock page.
- Copilot quarterly analysis is typed as `Record<string, unknown>` on the client.
- Portfolio intelligence panel treats missing query data as `—` rather than error.
- Phase 5 list endpoints that fall back to memory can return empty success instead of 5xx.

Live payload verification against a running API was **UNVERIFIED** in this audit.
