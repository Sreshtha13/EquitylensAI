# EquityLensAI — P1 Authenticated Persistence E2E Report

**Date:** 2026-12-25  
**Status:** BLOCKED — browser CRUD persistence after refresh and backend restart was not executed

## 1. Existing framework

No Playwright, Cypress, or frontend unit-test runner exists. Frontend `package.json` has no `test` script. A new E2E framework was not introduced.

Backend Vitest suites cover in-memory authenticated API CRUD. Those tests use `NODE_ENV=test` memory stores and are not durable persistence evidence.

## 2. Required flows

| Flow | Result |
|---|---|
| Registration against staging | Not executed |
| Login / logout / session refresh | Partially checked in UI/API; see auth lifecycle report |
| Password recovery email callback | Not executed |
| Protected routes | Unauthenticated `/portfolio` showed Sign In gate; login redirect preserved `?redirect=/portfolio` |
| Watchlist CRUD surviving refresh | Not executed |
| Portfolio CRUD and transactions surviving refresh | Not executed |
| Alerts, research, saved comparisons, saved screens, notifications | Not executed |
| Database record verification after UI create | Not executed |
| Backend restart survival | Not executed |
| Cross-user denial after UI create | Not executed with real users |

Creating authenticated records on the configured production-linked database was not performed.

## 3. Browser checks actually executed

- `GET http://localhost:3000/login?redirect=/portfolio` rendered the sign-in form.
- Invalid credentials displayed `Invalid login credentials` and stored neither access nor refresh tokens.
- Unauthenticated `/portfolio` displayed the Sign In / Create Account gate.
- Portfolio Sign In navigated to `/login?redirect=/portfolio`.
- `/reset-password` without a recovery token displayed the missing/expired link message and disabled submission.

These checks do not prove durable authenticated persistence.

## 4. Failure-path coverage

| Scenario | Evidence |
|---|---|
| Unauthenticated API | Live `GET /api/v1/watchlists` → 401 |
| Invalid login | Browser + `authLifecycle.test.ts` |
| Persistence write failure | `persistence.test.ts` in-memory/durable-failure unit tests |
| Network / DB unavailability E2E | Not executed in browser |
| Duplicate submissions E2E | Not executed in browser |

## 5. Defects and remaining work

No new authenticated persistence defect was confirmed in this blocked E2E pass. The production Next build temporarily broke the running frontend dev server by replacing `.next`; the frontend was restarted before the gate checks above.

Operator actions:

1. Provide isolated staging users.
2. Add or run a browser E2E suite against staging.
3. For each CRUD flow: create in UI, confirm API + database, refresh, restart backend, update/delete, and confirm User B is denied.
