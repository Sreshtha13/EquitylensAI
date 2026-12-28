# EquityLensAI — P1 Authentication Lifecycle Report

**Date:** 2026-12-25  
**Status:** PARTIAL — automated lifecycle tests and limited browser checks passed; live email verification, recovery callback, and provider revocation remain unverified

## 1. Implementation notes

This pass added:

- `POST /api/v1/auth/refresh`
- frontend persistence of refresh tokens
- session restore that attempts refresh after access-token rejection
- test-mode revocation of mock access/refresh tokens after logout

The frontend still clears local auth state if the backend rejects a session. It does not keep an authenticated UI after a failed `GET /api/v1/auth/session`.

Logout still clears local tokens even if the provider logout call fails. The UI therefore does not remain authenticated locally; provider-side revocation failure is a remaining operational risk.

## 2. Automated tests

`backend/tests/authLifecycle.test.ts` passed 8/8:

- invalid credentials and missing session tokens
- register, protected route, logout, and reuse of the logged-out mock token rejected
- reset without recovery token → 401
- unauthenticated ingest → 401
- login + refresh
- invalid refresh token → 401
- forgot-password generic success message
- reset with invalid token in isolated test env → 503 because no identity provider is configured

These tests use the isolated test memory/auth path. They are not live Supabase Auth evidence.

## 3. Browser / live checks executed

| Check | Result |
|---|---|
| Login page render | Passed |
| Invalid credentials | Passed — `Invalid login credentials`, no tokens stored |
| Protected `/portfolio` gate | Passed |
| Return path `/login?redirect=/portfolio` | Passed |
| Reset page missing token | Passed — missing/expired message, submit disabled |
| Live `POST /api/v1/auth/refresh` with invalid token | HTTP 401 |
| Registration + email verification | Not executed |
| Successful live login | Not executed — no staging test user was created |
| Recovery email callback | Not executed |
| Live token refresh with a real refresh token | Not executed |
| Live logout revocation | Not executed |

## 4. Remaining gaps

- Email verification depends on Supabase Auth configuration that was not exercised.
- Recovery email delivery and callback were not exercised.
- Frontend automated tests do not exist.
- Successful authenticated browser session was not created in this pass.

## 5. Defects fixed in this pass

- Login returned a refresh token that the frontend never stored or used.
- No refresh endpoint existed.
- Test logout did not invalidate mock tokens.

## 6. Operator actions

1. On staging, register a user and complete email verification if enabled.
2. Login, refresh, expire, and revoke the session.
3. Complete password recovery from the email callback.
4. Confirm the frontend never shows an authenticated state after backend rejection.
