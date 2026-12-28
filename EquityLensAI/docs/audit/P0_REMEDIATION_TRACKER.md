# EquityLensAI — P0 Remediation Tracker

**Updated:** 2026-12-25  
**Rule:** Status is `VERIFIED` only after the relevant checks have actually been executed.

**Part 1 scope note:** The implementation changes listed below were already present as modified/untracked worktree content when this baseline pass began. This pass changed documentation only. The status column reflects evidence in this tracker plus the independent current-checkout test run below; it does not imply that Part 1 implemented or accepted the fixes.

| ID | Issue | Root Cause | Files Changed | Fix Implemented | Tests Added | Verification | Status |
|---|---|---|---|---|---|---|---|
| INF-001 | FRONTEND_URL accepted malformed values; production could default to localhost | `z.string().default(...)` with no URL/protocol checks | `backend/src/config/env.ts`, `backend/src/server.ts`, `backend/tests/env.test.ts` | URL, protocol, production HTTPS, Render hostname normalization, descriptive errors, startup exit on invalid env | Production HTTPS, local HTTP, malformed, unsupported protocol, missing production URL | Current full run: `env.test.ts` 12/12. The separate server-process exit claim was recorded earlier and not re-run in Part 1 | VERIFIED |
| INF-002 | Readiness returned ready/degraded HTTP 200 during DB failure | Health service treated DB errors as degraded | `backend/src/services/healthService.ts`, `backend/src/controllers/healthController.ts`, `backend/src/db/client.ts`, `backend/tests/health.test.ts`, `docker-compose.yml`, `Dockerfile.backend`, `render.yaml` | Liveness vs readiness split; DB ping with 3s timeout; HTTP 503 when not ready; orchestrator probes use `/health/ready` | DB unavailable and timeout cases; secret-free payload assertions | Current full run: `health.test.ts` 7/7, including mocked unavailable and timeout cases. No live DB outage was induced; prior live healthy-DB probe was not re-run | VERIFIED |
| INF-003 | Private writes could succeed in memory after PostgREST failure | Catch-and-fallback repositories; writes ignored `ok` | Repository modules, `backend/src/db/persistence.ts`, `backend/src/db/postgrest.ts`, `backend/tests/persistence.test.ts` | Memory persistence only when `NODE_ENV=test`; durable writes throw on failure | Durable portfolio/watchlist/news write failures; test-only memory | `persistence.test.ts` pass. Residual: instrument disk-cache save logs and continues; `syncFromDatabase` can return false | FIXED |
| INF-004 | Missing FX replaced with 84.0 or 1.0 | `currencyService` fallback estimate; accounting `?? 1.0` | `backend/src/portfolio/services/currencyService.ts`, accounting/valuation services, portfolio UI, `backend/tests/fxCurrency.test.ts` | Explicit VERIFIED/STALE/UNAVAILABLE/INVALID; identity 1.0 only when currencies match; no fabricated conversion | Identity, verified, missing, invalid, stale, historical | Current full run: `fxCurrency.test.ts` 8/8; source search found no remaining `84.0` or missing-rate `?? 1.0` FX fallback. Provider calls and authenticated portfolio UI were not live-tested | VERIFIED |
| INF-005 | Migration apply/upgrade/rollback not verified | No local Postgres/Docker; isolated staging unavailable | none | File review only; no destructive migration edits | none | Nine SQL files reviewed. Clean apply, upgrade, and rollback were not executed | BLOCKED |
| INF-006 | RLS not independently verified with JWTs; service role bypasses RLS | Backend uses service role | none in this pass | Source RLS review; API unauthenticated 401 probes; memory-store cross-user tests | Existing `securityCrossUser.test.ts` | Current full run: memory-store cross-user tests 4/4. Live User A/User B JWT RLS tests were not executed. `watchlist_items` has no UPDATE policy | BLOCKED |
| INF-007 | News tests depend on live providers/DB | No isolation; ingest hit network | `backend/tests/phase8News.test.ts`, news sanitizers | Deterministic fixtures, mocked fetch, isolated env | Truncated HTML sanitizer coverage | Current full run: `phase8News.test.ts` 24/24 once. Three consecutive passes are recorded in earlier reports but were not re-run in Part 1 | VERIFIED |
| INF-008 | OpenAPI/docs missing routes and mismatched contracts | Spec lagged later phases | `backend/src/docs/openapi.ts`, `docs/openapi.json`, `docs/api.md` | Documented active routes; corrected users/me, watchlist update/delete/reorder, ingest auth; removed CookieAuth | `docs.test.ts` | Current built spec/static comparison: 108 paths each, no missing paths or methods; `docs.test.ts` 5/5. Live served endpoint and exhaustive route parity not checked in Part 1 | VERIFIED |
| INF-009 | Password reset UI missing; logout errors swallowed | Incomplete recovery page; best-effort logout | `frontend/app/reset-password/page.tsx`, `frontend/app/login/page.tsx`, `backend/src/services/authService.ts`, `backend/tests/authLifecycle.test.ts` | Reset page, logout/recovery provider errors, login redirect query | Invalid credentials, session, logout, reset without token, ingest auth | Current full run: `authLifecycle.test.ts` 4/4. Provider token revocation, live reset-token expiry/single-use, and browser flows were not re-run in Part 1 | FIXED |
| INF-010 | Backup restore not demonstrated | No restore drill executed | none | none | none | Docker/`psql` unavailable. Restore not performed | BLOCKED |

## Part 1 independent baseline execution

Executed from the application root on 2026-12-25 against the current, already-modified worktree:

| Command | Result |
|---|---|
| `npm run lint` | PASS (exit 0) |
| `npm run typecheck` | PASS (exit 0) |
| `npm test` | PASS — 34 files, 291 tests, 177.38s |
| `npm run build` | PASS — shared, backend, frontend; 28 static Next.js pages |

Target test evidence from that full run: `env.test.ts` 12/12; `health.test.ts` 7/7; `persistence.test.ts` 6/6; `fxCurrency.test.ts` 8/8; `phase8News.test.ts` 24/24; `docs.test.ts` 5/5; `authLifecycle.test.ts` 4/4; `securityCrossUser.test.ts` 4/4.

The completed local suite is not live-service acceptance evidence. No production database outage was induced; no persistent database round trip, real FX request, live auth-token revocation, JWT-based RLS isolation, migration application, or backup restore was performed.

## Execution dependencies and recommended order

| Order | ID | Prerequisite / dependency |
|---:|---|---|
| 1 | INF-001 | Validate configuration consumers in Render/Compose after environment validation is finalized. |
| 2 | INF-002 | Requires the database configuration contract from INF-001; live DB shutdown probe remains separate. |
| 3 | INF-003 | Requires durable database credentials/target for end-to-end persistence verification; repository unit tests do not need it. |
| 4 | INF-004 | No code prerequisite; verify provider freshness and user-visible handling separately from mocked tests. |
| 5 | INF-007 | Independent; complete test isolation before treating news suite stability as proven. |
| 6 | INF-009 | Live Supabase Auth required for token revocation and recovery-link lifecycle acceptance. |
| 7 | INF-008 | Recheck after route/auth changes; current static spec copy matches the built source (108 paths), but exhaustive route parity is not tested. |
| 8 | INF-010 | Requires an identified backup artifact and isolated restore destination; demonstrate data validation after restore. |
| 9 | INF-005 | Requires disposable PostgreSQL/Supabase target and migration runner; validate fresh apply and upgrade before marking complete. |
| 10 | INF-006 | Depends on INF-005’s validated schema plus two independent live test users/JWTs; exercise direct RLS and API-level isolation. |

### Part 1 disposition

The source fixes currently in the worktree pass local lint, typecheck, tests, and builds. INF-005, INF-006, and INF-010 remain blocked on external evidence. INF-003 and INF-009 are recorded as `FIXED`, not `VERIFIED`, because persistence/auth-provider behavior was not validated against live services. The frontend route audit and final acceptance audit are outside Part 1 and were not started.
