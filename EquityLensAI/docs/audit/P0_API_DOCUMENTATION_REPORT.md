# EquityLensAI — P0 API Documentation Report

**Date:** 2026-12-24  
**Canonical spec:** `backend/src/docs/openapi.ts`, served at `/openapi.json`  
**Static copy:** `docs/openapi.json`  
**Narrative docs:** `docs/api.md`

## Method

Actual Express routes in `backend/src/routes/*.ts` were compared with the in-code OpenAPI document and `docs/api.md`. Live `GET http://localhost:4000/openapi.json` returned **108** paths after remediation.

## Baseline mismatches (confirmed)

| Documented contract | Actual backend |
|---|---|
| `DELETE /api/v1/auth/account` | `DELETE /api/v1/users/me` |
| `PUT /api/v1/users/me/profile` | `PATCH /api/v1/users/me` |
| `PUT /api/v1/users/me/preferences` | `PATCH /api/v1/users/me/preferences` |
| Watchlist update as `PUT` | `PATCH /api/v1/watchlists/:watchlistId` |
| Watchlist item delete by `{itemId}` | `DELETE /api/v1/watchlists/:watchlistId/items/:symbol?exchange=` |
| Missing reorder route | `PATCH /api/v1/watchlists/:watchlistId/items/reorder` |
| Missing portfolios, alerts, notifications, research groups | Routes exist and require auth |
| CookieAuth on screener saved routes | Backend `requireAuth` accepts Bearer tokens only; CookieAuth was not defined in `securitySchemes` |
| `docs/api.md` CORS claimed no wildcard | Runtime CORS also allows `*.onrender.com`, `*.vercel.app`, and optional `*` |
| Unauthenticated ingest | `POST /news/ingest` and `POST /stocks/ingest` now require auth |

## Remediation

- Expanded OpenAPI to include health/readiness, auth session, portfolios, alerts, notifications, research, news detail, compare saved detail, and watchlist reorder.
- Corrected HTTP methods and path parameters.
- Removed obsolete auth/account and profile PUT contracts from narrative docs.
- Removed CookieAuth from OpenAPI because the API does not implement cookie session authentication.
- Documented ingest authentication and readiness 503 behavior.
- Refreshed `docs/openapi.json` from the live spec (108 paths).

## Remaining documentation notes

- OpenAPI operation objects are not uniformly exhaustive for every request/response example.
- `/api/v1/metrics` and `/api/v1/financial/cache-stats` remain unauthenticated operational endpoints.
- Narrative docs now point to OpenAPI as the canonical contract.

## Verification

- Live OpenAPI includes `/api/v1/watchlists/{watchlistId}/items/reorder`.
- Live OpenAPI documents watchlist update as `patch`, not `put`.
- `tests/docs.test.ts` is included in the post-fix focused suite.

## Acceptance

Primary active API routes are documented in the served OpenAPI spec. Material narrative mismatches identified in baseline have been corrected. INF-008 is **VERIFIED** for the served contract, with residual example completeness noted above.
