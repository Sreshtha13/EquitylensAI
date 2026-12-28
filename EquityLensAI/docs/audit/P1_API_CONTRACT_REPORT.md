# EquityLensAI — P1 API Contract Report

**Date:** 2026-12-25  
**Status:** VERIFIED for repository route/OpenAPI parity; live authenticated contract sampling remains limited

## 1. Method

Registered Express routes were inventoried from `backend/src/routes/*.ts` and `backend/src/routes/index.ts`. Those operations were compared with `backend/src/docs/openapi.ts` and the static copy `docs/openapi.json`. Path parameters were canonicalized so `{ticker}` and `{symbol}` compare equal.

This is generated comparison against actual route registration, not a copy of narrative documentation.

## 2. Results

`backend/tests/apiContract.test.ts` passed 5/5:

- every inventoried `/api/v1` route/method is documented
- no obsolete documented `/api/v1` operations remain
- `docs/openapi.json` operations match the in-code spec
- private prefixes require `BearerAuth`
- live `/openapi.json` path count matches the in-code spec

`backend/tests/docs.test.ts` passed 5/5.

OpenAPI path count after this pass: **109**.

## 3. Contract corrections made

- Added `POST /api/v1/auth/refresh`.
- Corrected register request field from `fullName` to `displayName`.
- Corrected reset-password to Bearer recovery token + `{ password }`, matching the controller.
- Regenerated `docs/openapi.json`.
- Documented refresh in `docs/api.md`.

## 4. Residual documentation notes

- Some OpenAPI response bodies remain summary-level rather than full Zod schemas.
- HTML docs routes (`/docs`, `/reference`) are documentation UI, not business API operations.
- Unversioned mounts of `v1Router` still exist in `app.ts`; narrative docs state that unversioned business endpoints are not the public contract.

## 5. Live checks

- `GET /openapi.json` is covered by automated tests against `createApp()`.
- Exhaustive live authenticated request/response sampling against staging was not executed.
