# API conventions

All application endpoints are versioned:

```text
/api/v1
```

Unversioned business endpoints are not used.

## Interactive API Documentation (Scalar)

EquityLensAI serves modern, interactive API documentation powered by [Scalar](https://scalar.com) with OpenAPI 3.1:

- **Interactive UI:** [http://localhost:4000/docs](http://localhost:4000/docs) (also mirrored at `/api/v1/docs` and `/reference`)
- **OpenAPI 3.1 Spec (JSON):** [http://localhost:4000/openapi.json](http://localhost:4000/openapi.json) (and `/api/v1/openapi.json`)
- **Static OpenAPI Spec:** [`docs/openapi.json`](openapi.json)

The Scalar reference provides an interactive sandbox for testing endpoints, viewing payload schemas, checking parameter validations, and generating client snippets in multiple languages.

## Health

```http
GET /api/v1/health
```

Successful response:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "equitylensai-api",
    "timestamp": "2026-10-08T14:00:00.000Z"
  }
}
```

This endpoint does not call market-data providers, databases, or AI services.

## Success envelope

```json
{
  "success": true,
  "data": {}
}
```

## Error envelope

```json
{
  "success": false,
  "error": {
    "code": "SOME_ERROR_CODE",
    "message": "Human readable message"
  }
}
```

Validation failures use `VALIDATION_ERROR` and may include a `details` object from Zod. Production responses never include stack traces, API keys, or credentials.

## Request ID

Every response includes:

```text
X-Request-ID
```

If the client sends that header, the value is echoed. Otherwise the API generates a UUID. The same ID is attached to structured logs.

## CORS

The API allows origins listed in `FRONTEND_URL` and `CORS_ORIGIN`. It also currently allows any `*.onrender.com` or `*.vercel.app` origin, and `*` if that value is present in the allow-list. Production deployments should treat this as an explicit configuration risk and restrict origins to known frontends.

## Health and readiness

```http
GET /api/v1/health
GET /api/v1/health/ready
GET /api/v1/health/dependencies
GET /api/v1/metrics
```

`/health` is a liveness probe and does not check the database. `/health/ready` returns HTTP 200 only when mandatory dependencies, including database connectivity, succeed. Database failure or ping timeout returns HTTP 503 with a sanitized readiness payload.

## Canonical contract

The live OpenAPI 3.1 document served at `/openapi.json` is the source of truth for methods, paths, authentication, and status codes. The static copy is [`docs/openapi.json`](openapi.json). Automated contract-drift detection lives in `backend/tests/apiContract.test.ts` and compares registered Express routes with the OpenAPI document.

Authentication also exposes `POST /api/v1/auth/refresh`, which exchanges a refresh token for a new access token. Invalid refresh tokens return HTTP 401.

## Market Data Endpoints (Implemented in Phase 2)

```text
GET  /api/v1/stocks/search?q={query}&market={market}&limit={limit}
GET  /api/v1/stocks/:symbol/quote?exchange={exchange}
GET  /api/v1/stocks/:symbol/history?exchange={exchange}&interval={interval}&from={from}&to={to}
POST /api/v1/stocks/ingest          Requires Bearer authentication
GET  /api/v1/stocks/ingest/status
GET  /api/v1/market/overview?market={market}
GET  /api/v1/market/providers
```

Every market quote and overview response adheres to the strict data provenance contract (`source`, `observedAt`, `retrievedAt`, `freshness`, `isStale`). See [docs/market-data.md](market-data.md) for complete details.

## AI Research (Phase 4)

```text
POST /api/v1/ai/research
```

Request body:

```json
{
  "symbol": "RELIANCE",
  "exchange": "NSE",
  "question": "Explain the available profitability and financial risk evidence."
}
```

`comparisonInstrument` may be supplied with a symbol and optional exchange. Comparison evidence is only included when reporting date and currency are compatible; the API does not convert currencies or rank companies. Request content is limited to 8 KB, questions to 800 characters, and the IP-based configured rate limit is 5 requests per minute by default. AI-disabled and upstream failures use the standard error envelope; they never return a simulated research answer.

Success payloads contain schema version `1.0`, qualitative interpretation with evidence IDs, trusted evidence items with source/period/freshness, missing-data notes, and a qualitative evidence-coverage level. The backend creates evidence records; the model cannot introduce sources or URLs. See [AI Research](ai-research.md) for data scope and limitations.

## Natural-language Screener (Phase 5 foundation)

```text
GET  /api/v1/ai/screener/metrics
POST /api/v1/ai/screener/interpret
POST /api/v1/ai/screener
```

The metric catalog, Gemini interpretation, persisted-metric ingestion, and bounded execution endpoint are implemented. Deployment requires applying the Supabase migration and running ingestion; execution reports database errors and coverage rather than fabricating results. See [Screener](screener.md) for setup, request/response details, data semantics, and limitations.

## Authentication, Watchlists, Favorites & Preferences (Phase 6)

Endpoints requiring authentication accept a standard `Authorization: Bearer <token>` header containing a Supabase JWT access token. Cross-user isolation is enforced server-side; users can only read and mutate their own data.

### Authentication Endpoints

```text
POST   /api/v1/auth/register          Register a new account (email, password, optional displayName)
POST   /api/v1/auth/login             Authenticate user with credentials
POST   /api/v1/auth/refresh           Exchange a refresh token for a new access token
POST   /api/v1/auth/logout            Invalidate current session (BearerAuth)
GET    /api/v1/auth/session           Return the authenticated session (BearerAuth)
POST   /api/v1/auth/forgot-password   Request password reset email
POST   /api/v1/auth/reset-password    Reset password with recovery token
```

### User Profile & Preferences Endpoints

```text
GET    /api/v1/users/me               Get authenticated user's profile (BearerAuth)
PATCH  /api/v1/users/me               Update user profile (displayName, avatarUrl) (BearerAuth)
DELETE /api/v1/users/me               Permanently delete user account after DELETE_ACCOUNT confirmation (BearerAuth)
GET    /api/v1/users/me/preferences   Get preferences (BearerAuth)
PATCH  /api/v1/users/me/preferences   Update preferences (BearerAuth)
GET    /api/v1/users/me/watchlist-news Watchlist-scoped news (BearerAuth)
```

### Watchlists Endpoints

Each user can create up to 50 named watchlists, and each watchlist can hold up to 100 instruments. Instruments are validated against real listed equities. Watchlist endpoints coordinate live quotes with Phase 2 market data services; if a provider is unavailable, item records are preserved and the quote failure is surfaced gracefully without aborting the watchlist response.

```text
GET    /api/v1/watchlists                     List user watchlists with item counts (BearerAuth)
POST   /api/v1/watchlists                     Create a named watchlist (BearerAuth)
GET    /api/v1/watchlists/:watchlistId        Get watchlist items with live market quotes (BearerAuth)
PATCH  /api/v1/watchlists/:watchlistId        Update watchlist name and description (BearerAuth)
DELETE /api/v1/watchlists/:watchlistId        Delete watchlist and contained items (BearerAuth)
POST   /api/v1/watchlists/:watchlistId/items  Add instrument to watchlist (BearerAuth)
PATCH  /api/v1/watchlists/:watchlistId/items/reorder  Reorder items by symbols array (BearerAuth)
DELETE /api/v1/watchlists/:watchlistId/items/:symbol?exchange=NSE  Remove item from watchlist (BearerAuth)
```

### Favorites Endpoints

Allows users to star genuinely supported equities (NSE/BSE). Favorites persist across sessions and coordinate live quotes.

```text
GET    /api/v1/favorites                      List user favorites with live market quotes (BearerAuth)
POST   /api/v1/favorites                      Add stock to favorites (BearerAuth)
DELETE /api/v1/favorites/:symbol?exchange=... Remove stock from favorites (BearerAuth)
```

## Additional authenticated and public route groups

The following groups are implemented and documented in OpenAPI:

- News and announcements, including `POST /api/v1/news/ingest` which requires authentication
- Screener metrics, templates, run, saved screens, and run history
- Company comparison and saved comparisons
- Portfolios, holdings, transactions, import, and performance
- Alerts and notifications
- Research projects, notes, reports, versions, and exports
- Copilot sessions at `/api/v1/copilot`, including document upload and analysis products
- Deterministic red flags at `/api/v1/risk`
- Valuation Studio models at `/api/v1/valuation`, including `PATCH /api/v1/valuation/models/:id` and snapshot reproduce
- Financial analysis, statements, health score, and cache stats

Validation failures return HTTP 400 with `VALIDATION_ERROR`. Missing or invalid Bearer tokens return HTTP 401. Cross-user access is rejected by backend ownership checks.

## Client usage

The frontend calls the API through `frontend/services/api/client.ts`:

- `apiClient.get`
- `apiClient.post`
- `apiClient.put`
- `apiClient.patch`
- `apiClient.delete`

The client automatically injects the active Supabase JWT Bearer token into outgoing requests when available. Failed HTTP responses throw `ApiClientError` with `status` and `code`.
