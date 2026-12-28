# EquityLensAI — P0 Frontend Route Audit

**Date:** 2026-12-24  
**App:** Next.js 15 App Router, 30 `page.tsx` routes  
**Auth model:** Client-side gates only. No Next.js `middleware.ts`. Backend `requireAuth` remains the API authorization layer.  
**Credentials:** Authenticated CRUD was not browser-tested. No user session was created against the live database.

Legend for remediation: `VERIFIED` = exercised in this pass; `PARTIAL` = unauthenticated or public path exercised, authenticated path not; `OPEN` = unresolved issue remains.

## Inventory

| Route | Access | Data dependencies | Buttons/actions | Loading | Empty | Error | Form validation | CRUD | Responsive | Tests | Issues | Remediation |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | Public | Health liveness, market overview | Open Market Terminal, NSE/US | Health “Checking API connectivity” | N/A | Health failure path exists in `ApiStatus` | N/A | N/A | Mobile content readable; mobile menu added | None | Home health uses liveness, not readiness. Quotes labeled Live after session close | PARTIAL |
| `/dashboard` | Public | None | None | N/A | Placeholder copy | N/A | N/A | N/A | Not separately rechecked | None | Placeholder: “Coming in the next phase.” | OPEN |
| `/stocks` | Public | Instrument search/featured list | Search, featured links | Search-driven | Featured list present | Search error UI exists in component | Search input | N/A | Tablet snapshot loaded featured list | None | Featured list is curated, not full universe | VERIFIED |
| `/stocks/[exchange]/[symbol]` | Public | Quote, profile, history, financials, news, announcements | Tabs, chart ranges, favorite/watchlist/alert/portfolio, compare, refresh | Quote/chart load after first paint | Missing financials show Unavailable | Quote/news/announcement unavailable states exist | N/A | Favorite/watchlist/alert require auth; not exercised signed-in | Desktop verified for RELIANCE | None | RELIANCE showed ₹1,228.80, Angel One, timestamps. “Live” shown while quote timestamp was hours earlier | VERIFIED public path |
| `/market` | Public | Overview, quote, history | NSE/US, search, intervals | Index cards load | N/A | Provider failure surfaces via quote components | Search | N/A | Mobile 390px: no page overflow; hamburger works | None | Indices labeled Live at 12:25 AM with last observation earlier | VERIFIED |
| `/news` | Public | `/api/v1/news` | Category filters, AI summary, outbound links | Initial loading state in page | Empty feed handling exists | Error state exists | N/A | N/A | Desktop verified | None | HTML remnants removed after sanitizer fix | VERIFIED |
| `/announcements` | Public | `/api/v1/announcements` | Exchange/category filters, Details, original filing | Feed load | Empty handling exists | Error handling exists | N/A | N/A | Desktop verified | None | NTPCGREEN and other NSE filings rendered from durable store | VERIFIED |
| `/announcements/[id]` | Public | Announcement detail | Back, filing links, AI summary | Present | N/A | Not-found/error handling exists | N/A | N/A | Desktop previously verified | None | Detail previously opened for a live filing | VERIFIED |
| `/screener` | Public run; save requires auth | Metrics catalog, `/screener/run` | Templates, filters, Run Screen, Save Strategy | Running Screen… | Results table after run | Error banner | Numeric condition value | Save unauthenticated not fully exercised | Desktop verified | None | Run Screen initially failed with Invalid request because payload included `schemaVersion`. Fixed; rerun returned 143 matches | VERIFIED after fix |
| `/screener/saved` | Authenticated | Saved screens | Sign-in gate | Auth loading | Empty after auth | Retry/error handling | N/A | Authenticated CRUD not exercised | Not rechecked signed-in | None | Unauthenticated gate previously verified | PARTIAL |
| `/compare` | Public compare; save auth | Compare API, history | Period toggles, Save Set, Find Peers, AI synthesis | Metric load | Need 2 symbols | Error handling exists | Symbol search | Save unauthenticated not fully exercised | Desktop verified | None | TCS/INFY comparison rendered ₹ prices. INFY P/B 424.75x and EV/EBITDA 895.72x look inconsistent with TCS and need data-quality investigation | VERIFIED public path |
| `/compare/saved` | Authenticated | Saved comparisons | Sign-in, Retry, delete/duplicate | Auth loading | Empty after successful load | Error does not collapse into empty state | N/A | Authenticated CRUD not exercised | Desktop unauth gate verified | None | Unauthenticated users see sign-in, not empty saved sets | PARTIAL |
| `/research` | Mixed | Projects if auth; financials public | New Research Project, tabs, Quick Analyzer | Project/analysis loading | Unauth empty copy asks to sign in | Analysis Retry | Create modal when auth | Create unauth redirects to `/login` | Desktop verified | None | New Research Project redirected to login | VERIFIED unauth |
| `/research/templates` | Authenticated | Templates API | Sign-in gate | Auth/query loading | Empty after auth | Retry | N/A | Read-only | Desktop unauth gate verified | None | Previously blank unauth page now gated | PARTIAL |
| `/research/[researchId]` | Authenticated | Project, reports, financials | Status, reports, notes, exports | Skeleton | N/A | Not found for missing/unauthorized after auth | N/A | Authenticated CRUD not exercised | Desktop unauth gate verified after fix | None | Unauth previously showed Not Found; now Sign In with redirect | PARTIAL |
| `/research/[researchId]/reports/[reportId]` | Authenticated | Report editor | Save, generate, refresh, export | Skeleton | N/A | Not found after auth | Title/section edits | Authenticated CRUD not exercised | Desktop unauth gate verified after fix | None | Unauth previously showed Report Not Found; now Sign In | PARTIAL |
| `/login` | Public | Auth API | Sign In, forgot password, register | Submitting state | N/A | Invalid credentials message | Required email/password | N/A | Desktop verified | None | `redirect` query honored with relative-path check | VERIFIED |
| `/register` | Public | Auth API | Create account | Submitting/verification pending | N/A | API error display | Required fields | N/A | Form previously verified | None | Ignores `redirect` query; always sends completed signup to `/watchlists` | OPEN |
| `/forgot-password` | Public | Recovery API | Submit email | Submitting | N/A | Error display | Required email | N/A | Page previously verified | None | Live email delivery not exercised | PARTIAL |
| `/reset-password` | Public with recovery token | Reset API | Update password | Token parse on mount | N/A | Missing token warning; submit disabled | Password match | N/A | Missing-token state verified | None | Live recovery-token completion not exercised | PARTIAL |
| `/portfolio` | Authenticated | Portfolios API | Sign-in gate, create | Auth loading | Empty after auth | Error handling added earlier | Create form | Authenticated CRUD not exercised | Unauth gate previously verified | None | FX Unavailable badges exist in summary/holdings components; live signed-in FX UI not verified | PARTIAL |
| `/portfolio/[portfolioId]` | Authenticated | Portfolio detail | Redirect to login with return path | Auth loading | N/A | Not found after auth | Transaction forms | Authenticated CRUD not exercised | Unauth redirect previously verified | None | Persistence after refresh not verified | PARTIAL |
| `/watchlists` | Authenticated | Watchlists API | Sign-in gate, create | Auth loading | Empty after auth | Error copy exists | Create form | Authenticated CRUD not exercised | Unauth gate previously verified | None | Persistence after refresh not verified | PARTIAL |
| `/watchlists/[watchlistId]` | Authenticated | Watchlist detail + quotes | Sign-in gate, add/remove/edit/delete | Auth/query loading | N/A | Error vs not found | Add instrument search | Authenticated CRUD not exercised | Unauth gate verified earlier | None | Persistence after refresh not verified | PARTIAL |
| `/favorites` | Authenticated | Favorites API | Sign-in gate | Auth loading | Empty after auth | Error handling | N/A | Authenticated CRUD not exercised | Unauth gate previously verified | None | Persistence after refresh not verified | PARTIAL |
| `/alerts` | Authenticated | Alerts API | Sign-in gate, create/preview | Auth loading | Empty after auth | Error handling added earlier | Alert form | Authenticated CRUD not exercised | Unauth gate previously verified | None | Persistence after refresh not verified | PARTIAL |
| `/notifications` | Authenticated | Notifications API | Sign-in gate, mark read | Auth loading | Empty after auth | Error handling added earlier | Preferences | Authenticated CRUD not exercised | Unauth gate previously verified | None | Persistence after refresh not verified | PARTIAL |
| `/settings/profile` | Authenticated | Profile API | Sign-in gate, save | Auth loading | N/A | API error display | Profile fields | Authenticated update not exercised | Unauth gate previously verified | None | Persistence after refresh not verified | PARTIAL |
| `/settings/preferences` | Authenticated | Preferences API | Sign-in gate, save | Auth loading | N/A | API error display | Preference enums | Authenticated update not exercised | Unauth gate previously verified | None | Persistence after refresh not verified | PARTIAL |
| `/settings/security` | Authenticated | Delete account API | Sign-in gate, delete | Auth loading | N/A | API error display | Confirmation | Delete not exercised | Unauth gate previously verified | None | Destructive delete not tested | PARTIAL |

## Cross-cutting findings

### Functional completeness
- Public market, news, announcements, compare, and screener workflows are usable after the screener payload fix.
- Dashboard remains a placeholder.
- Authenticated CRUD for watchlists, favorites, portfolios, alerts, notifications, and preferences was not verified in the browser.

### Loading, empty, error
- Protected pages generally show a sign-in gate when unauthenticated.
- Compare saved and research templates now distinguish error from empty.
- Research workspace/report unauthenticated views now ask for sign-in instead of Not Found.

### Protected routes
- Unauthenticated users cannot use private APIs (HTTP 401).
- Frontend protection is client-side. Direct HTML for protected routes can still be requested; the page then gates.
- Login redirect is preserved for relative paths.

### Responsive
- Desktop public routes were exercised.
- Mobile 390px: primary nav was previously unreachable because links were `hidden md:flex` with no menu. A hamburger menu was added and used to open Markets.
- Market page at 390px had `scrollWidth === innerWidth`.
- Tablet snapshot showed desktop nav. Authenticated mobile CRUD was not exercised.

### Financial presentation
- RELIANCE and market indices used ₹ / Indian grouping and provider attribution.
- News excerpts no longer contain truncated HTML.
- Portfolio UI can display `Unavailable` and FX status badges, but signed-in portfolio valuation was not browser-verified.
- Quotes can be labeled Live after the cash session, which overstates freshness.
- INFY valuation multiples from the financial analysis API are extreme relative to TCS and remain an open data-quality risk.

## Frontend automated tests

No frontend unit, integration, or E2E tests exist. `frontend/package.json` has no test script.

## Production build

The final production build succeeded with 28/28 static pages after the last frontend edits.
