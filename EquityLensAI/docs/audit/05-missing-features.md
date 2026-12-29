# EquityLensAI — Missing Features

**Date:** 2026-12-29  
**Scope:** Capabilities that are absent, stubbed, blocked on external feeds, or present in API/schema without a usable product path.

Honest unavailability (API returns `unavailable` / null, UI explains why) is listed separately from silent gaps.

---

## 1. BLOCKED — licensed or external data

| ID | Feature | Why blocked | Current honest behavior |
|---|---|---|---|
| STK-005 | Structured shareholding % / promoter-FII-DII | Licensed feed required | Filings or `unavailable`; `structuredPattern: null` |
| RSK-002 | RED-007 / RED-008 pledge & holding rules | Same feed | Rules marked unavailable |
| STK-006 | Segment financials | Current providers lack segments | Always `availability: 'unavailable'` |
| MKT-010 | Market breadth / leaders | No breadth feed | Nulls + `unavailable` |
| MKT-011 | FII/DII activity | No institutional feed | Nulls + note |
| PF-013 | Mutual fund NAV pricing | No NAV provider | `instrument_kind` only |

Do not fill these with estimates.

---

## 2. NOT_STARTED — product or platform

| ID | Feature | Evidence |
|---|---|---|
| AUTH-009 | Next.js `middleware.ts` route protection | File absent |
| AUTH-010 | In-app password change | Security page links to forgot-password |
| ALT-010 | Email alert delivery | `RESEND_*` unused; no sender in `backend/src` |
| ALT-011 | Push notifications | Schema channel `push` only |
| CCH-002 | Redis L2 cache | No Redis dependency; memory only |
| PF-015 | Broker statement parsers | Generic CSV only |
| RSK-003 | Portfolio notifications for new critical flags | Documented unimplemented in Phase 4 limits |
| DAT-009 | Shareholding ingestion job wiring | Handler file exists, not registered |
| OPS-005 | Frontend automated tests | No script, no test files |
| UI-002 | Real dashboard | Placeholder page |

---

## 3. BACKEND_ONLY — API/schema without UI

| ID | Feature | Backend | Frontend gap |
|---|---|---|---|
| CAL-002 | Calendar symbol ingest | `GET /calendar/events/ingest/:symbol` | Empty state cites the API; no in-app ingest control |
| CAL-003 | Event subscriptions | GET/POST `/calendar/subscriptions` | Client helper unused; Settings copy is false |
| CAL-004 | Event reminders | GET/POST `/calendar/reminders` | No UI; delivery job not found |
| PF-011 | Consolidated holdings | GET `.../holdings/consolidated` | Intelligence panel lists brokers, not consolidated holdings table |
| PF-012 | Import reconciliation | GET `.../import/reconciliation` | No dedicated UI |
| DAT-004 | EOD batch trigger | Admin POST | No ops UI |
| MKT-014 | Canonical historical ingest | POST instruments ingest | No UI |
| FIN-005 | Durable financial statement sync | Worker job | Stock financials still Yahoo/memory path |

---

## 4. UI_ONLY or UI ahead of behavior

| ID | Feature | Gap |
|---|---|---|
| UI-002 | Dashboard | Static placeholder |
| UI-004 | Theme / landing / density | Saved, not applied |
| AUTH-007 | Preferences | Same |
| ALT-009 | Settings “Alert Delivery” | Static badges; does not load/save `/notifications/preferences` |
| RES-001 | Research peers/news tabs | Types exist; no UI |
| COP-003 | Copilot analysis products | APIs exist; UI emphasizes quarterly |

---

## 5. PARTIAL — started but not product-complete

| ID | Feature | Missing piece |
|---|---|---|
| ALT-004 | Corporate event alerts | Evaluator skip; no create UI |
| ALT-005 | Watchlist metric alerts | Wrong/partial evaluation; no create UI |
| ALT-006 | Alert scheduler config | Env vars unused |
| ALT-007 | Manual evaluate | Global side effect |
| NEWS-003/004 | News ingest automation | Default boot does not schedule |
| DAT-003 | Financial-data worker | Default disabled |
| DAT-008 | Canonical cutover | Dual models |
| PF-006 | TWR UI | Range locked to 1Y |
| PF-007 | Portfolio risk | Beta blocked |
| PF-008 | Tax | Preliminary; migration apply UNVERIFIED |
| PF-009 | Dividends | Event sync partial; RLS defect |
| PF-010 | Brokers | Labels only; memory fallback |
| PF-014 | ETFs | No dedicated analytics |
| STK-007 | Corporate action adjustments | Partial pipeline |
| SCR-004 | Phase 3 screener filters | Code present; migration apply UNVERIFIED |
| CAL-001 | Calendar | Depends on ingest; often empty |
| ADM-001 | Admin APIs | No admin role |
| OPS-003 | OpenAPI | Phase 5 + calendar gaps |
| OPS-004 | CI | Backend tests currently failing |
| MKT-008 | Canonical quotes | Fallback to legacy |
| MKT-013 | Instrument ingest authz | Any user |

---

## 6. Verification missing (treat as BLOCKED / UNVERIFIED)

| ID | Feature | Why unverified |
|---|---|---|
| OPS-006 | Live two-user JWT RLS | Staging env not used; test body is a skip guard |
| OPS-007 | Apply migrations 10–16 | No staging apply log in this audit |
| MKT-002 | Live Angel session quotes | Market hours / credentials not exercised |
| AUTH-* durable | Production Auth email delivery | Not exercised |
| COP/AI live Gemini | `AI_RESEARCH_ENABLED` + key | Not exercised in browser |
| Backup restore | Ops drill | Last reports are historical; not re-run |

---

## 7. Intentionally out of scope / do not invent

- Fabricated shareholding, segments, FII/DII, breadth, or consensus EPS.
- Mock quote providers on production paths.
- A second ORM or parallel portfolio ledger.
- Tax advice beyond labeled preliminary estimates.

---

## 8. Missing empty / error / loading product states

- `/risk` loading.
- Portfolio intelligence query errors.
- Compare benchmark/history errors.
- Alerts list when DB is down (empty success).
- Calendar when events were never ingested (empty copy is operational, not user-facing).
