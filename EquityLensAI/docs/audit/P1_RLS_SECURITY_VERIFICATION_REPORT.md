# EquityLensAI — P1 RLS and JWT Security Verification Report

**Date:** 2026-12-25  
**Status:** BLOCKED — source inventory and API isolation tests passed; live two-user JWT RLS tests were not executed

A single confirmed cross-user data leak remains a release blocker. This pass found **no executed live JWT evidence** that one authenticated database user cannot read another user's rows through PostgREST.

## 1. Isolation model

The backend uses `SUPABASE_SERVICE_ROLE_KEY`. Service-role requests bypass RLS. API isolation therefore depends on repository queries filtering by authenticated `user_id`. Direct JWT/anon access to PostgREST is a separate control and still requires RLS.

The frontend does not embed the service-role key. Source search of `frontend/` found no `SERVICE_ROLE` usage.

Holdings are derived from `portfolio_transactions`; there is no separate holdings table.

## 2. Private-table inventory

| Table | Ownership mechanism |
|---|---|
| `user_profiles` | `auth.uid() = auth_user_id` |
| `user_preferences` | `auth.uid() = user_id` |
| `watchlists` | `auth.uid() = user_id` |
| `watchlist_items` | parent watchlist `user_id = auth.uid()` |
| `user_favorites` | `auth.uid() = user_id` |
| `alert_rules` | `auth.uid() = user_id` |
| `alert_events` | `auth.uid() = user_id` |
| `notifications` | `auth.uid() = user_id` |
| `notification_deliveries` | parent notification owner |
| `user_alert_preferences` | `auth.uid() = user_id` |
| `portfolios` | `auth.uid() = user_id` |
| `portfolio_transactions` | `auth.uid() = user_id` |
| `portfolio_snapshots` | parent portfolio owner |
| `saved_screens` | `auth.uid()::text = user_id` or `service_role` |
| `screener_runs` | `auth.uid()::text = user_id` or `service_role` |
| `saved_comparisons` | `auth.uid()::text = user_id` or `service_role` |
| `research_projects` | `auth.uid()::text = user_id` or `service_role` |
| `research_reports` | `auth.uid()::text = user_id` or `service_role` |
| `research_report_versions` | parent report owner |
| `research_notes` | `auth.uid()::text = user_id` or `service_role` |

Public/intentional read tables: news, announcements, market instruments, daily observations, calculation versions. Financial screener tables are service-role only.

## 3. Source policy findings

Verified in repository SQL:

- RLS is enabled on created application tables.
- Private SELECT policies are owner-scoped, not `USING (true)`.
- `screen_financial_companies` is SECURITY DEFINER, search_path pinned, execute revoked from `public`/`anon`/`authenticated`.

Source gaps addressed by unapplied migration `20261225100000_rls_ownership_hardening.sql`:

- missing `watchlist_items` UPDATE policy
- missing explicit `WITH CHECK` on several owner UPDATE policies
- transaction/report/note inserts that did not also prove parent ownership
- missing snapshot write policies
- missing explicit grants on alert/portfolio tables

These corrections were **not** applied to the configured production-linked database.

## 4. Two-user test results

Required live procedure: User A creates a record with a real JWT; User B attempts read/update/delete and ownership reassignment.

| Check | Result |
|---|---|
| Live User A / User B JWT against staging PostgREST | **Not executed** |
| Isolated staging project available | No |
| Configured database | Documented production project |
| Creating two test users on production | Not performed |

`backend/tests/liveRlsIsolation.test.ts` skips unless `LIVE_RLS_TEST=1` and `STAGING_SUPABASE_*` are set, and refuses the documented production project ID.

Memory-store API isolation tests **did** run and passed. They are not a substitute for JWT RLS evidence:

- `securityCrossUser.test.ts` 5/5
- existing watchlist/screener/research/portfolio isolation tests in phase suites

Unauthenticated live probe: `GET /api/v1/watchlists` returned HTTP 401.

## 5. Service-role and anonymous access

- Backend service-role use is limited to trusted server operations in source review.
- Frontend has no service-role credential.
- Anonymous private-table reads were not re-dumped in this pass.
- Live RLS effectiveness against JWT clients remains unverified.

## 6. Automated tests executed

| File | Result |
|---|---|
| `rlsInventory.test.ts` | 3/3 passed |
| `securityCrossUser.test.ts` | 5/5 passed |
| `liveRlsIsolation.test.ts` | 1/1 passed (skip path; live JWT not run) |

## 7. Operator actions

1. Create an isolated staging Supabase project.
2. Apply repository migrations, including the hardening migration after review.
3. Create User A and User B.
4. For every private resource, run the required create/read/update/delete/ownership-reassignment matrix with each user's JWT and the anon key.
5. Repeat through the backend API with real sessions.
6. Treat any successful cross-user read or write as a release blocker.

Until that matrix is executed, Phase 1 RLS verification remains blocked.
