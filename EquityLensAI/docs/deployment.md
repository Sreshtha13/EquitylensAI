# EquityLensAI — Deployment, Configuration & Release Runbook

## Render backend + Vercel frontend

This is the recommended split deployment for this repository. The Git repository root contains the `EquityLensAI` application directory. In both hosting dashboards, use that directory as the project/root directory so the root npm workspace manifest and lockfile are available.

> The repository's `render.yaml` Blueprint currently defines **both** a backend and a Render frontend. If you use it unchanged, Render will deploy both. To keep the frontend on Vercel, either create the backend as a Render Web Service from the dashboard (steps below), or remove/disable the frontend service in the Blueprint before applying it. Do not set the Vercel API URL to the Render URL plus `/api/v1`; frontend API paths already include `/api/v1`.

### 1. Prepare Supabase

1. Create or select the production Supabase project.
2. Apply and verify the migrations under `supabase/migrations/` in chronological order. Do not assume the live project has all repository migrations applied; compare its schema first.
3. Save the project URL and **service role key** for the Render backend only. Never put the service role key in Vercel or a `NEXT_PUBLIC_` variable.
4. In Supabase Auth URL configuration, add the eventual Vercel production domain to the allowed site/redirect URLs. Add preview URLs only if they are needed.

Current migration files:

```text
20261020213000_financial_screener.sql
20261021200000_auth_watchlists_preferences.sql
20261022200000_market_news_announcements.sql
20261023200000_alerts_notifications.sql
20261024200000_portfolio_tracking.sql
20261025200000_advanced_screener_saved_strategies.sql
20261026200000_saved_comparisons.sql
20261027200000_research_workbench_reports.sql
20261028200000_canonical_instruments_and_history.sql
20261225100000_rls_ownership_hardening.sql
```

### 2. Deploy the backend to Render

1. In Render, create a **New > Web Service** connected to this Git repository.
2. Set **Root Directory** to `EquityLensAI` (relative to the Git repository root).
3. Choose the Node runtime and Node.js 22 or newer. The repository pins Node 22 because `yahoo-finance2` 4.x requires it.
4. Configure:

   | Setting | Value |
   |---|---|
   | Build command | `npm ci --include=dev && npm run build -w @equitylensai/shared && npm run build -w @equitylensai/backend` |
   | Start command | `npm run start -w @equitylensai/backend` |
   | Health check path | `/api/v1/health/ready` |

   Let Render supply the `PORT` variable; do not hard-code a different port.
5. Add these backend environment variables in Render:

   | Variable | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `FRONTEND_URL` | Exact Vercel production origin, e.g. `https://your-app.vercel.app` |
   | `CORS_ORIGIN` | Exact allowed production origin(s), comma-separated if needed |
   | `SUPABASE_URL` | Supabase project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key; secret |
   | `LOG_LEVEL` | `info` |
   | `AI_RESEARCH_ENABLED` | `false` initially; set `true` only after adding `GEMINI_API_KEY` |
   | `GEMINI_API_KEY` | Optional; secret |
   | `ANGEL_API_KEY`, `ANGEL_CLIENT_ID`, `ANGEL_PASSWORD`, `ANGEL_TOTP_SECRET` | Optional market-data credentials; each secret |

   Add any other credentials required by the providers/features you intend to enable. Do not copy placeholder values from `.env.example`. Generate fresh credentials and keep secrets in Render's environment settings.
6. Deploy and check the Render service logs. Its API base is the service origin, for example `https://equitylensai-backend.onrender.com`.
7. Verify `https://<render-service>/api/v1/health` returns HTTP 200 before configuring Vercel.

The app currently permits requests from `.vercel.app` origins in its CORS callback. Keep `FRONTEND_URL`/`CORS_ORIGIN` set to your exact production origin regardless; consider tightening that broad preview-origin allowance before handling sensitive production traffic.

### 3. Deploy the frontend to Vercel

1. In Vercel, **Add New > Project**, import the same Git repository.
2. Set **Root Directory** to `EquityLensAI/frontend`, the directory containing the Next.js app's `package.json`. Enable Vercel's option to include files outside the root directory so the build can access the workspace root and `packages/shared`.
3. Select the Next.js framework preset and Node.js 22 or newer.
4. Configure:

   | Setting | Value |
   |---|---|
   | Install command | `cd .. && npm ci --include=dev` |
   | Build command | `cd .. && npm run build -w @equitylensai/shared && npm run build -w @equitylensai/frontend` |
   | Output directory | Leave the Next.js default |

5. Add the Vercel environment variable for **Production** (and Preview if required):

   | Variable | Value |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | Render service origin only, e.g. `https://equitylensai-backend.onrender.com` |

   This value is embedded into the Next.js build, so redeploy after changing it. Do not add `/api/v1` to the value: frontend service calls already use `/api/v1/...`.
6. Deploy. If using a custom domain, add it in Vercel and then update the Render `FRONTEND_URL`/`CORS_ORIGIN` values and the Supabase Auth allowed URLs to that exact HTTPS origin. Redeploy the backend after changing its environment.

`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are listed in the old Render Blueprint, but the current frontend API client uses the backend API; they are not required for this deployment flow unless a future frontend integration directly uses Supabase.

### 4. Verify the full deployment

1. Open the Vercel site and test registration/login. Confirm the browser calls the Render API and that there are no CORS or mixed-content errors.
2. Check Render logs and the health/dependency endpoints:

   ```text
   https://<render-service>/api/v1/health
   https://<render-service>/api/v1/health/ready
   https://<render-service>/api/v1/health/dependencies
   ```

3. Check a public stock-search request using a real symbol and confirm that quote/history responses show provider provenance and freshness:

   ```text
   https://<render-service>/api/v1/stocks/search?q=RELIANCE
   ```

4. Confirm private features actually persist by signing out and back in, and by testing that a second account cannot access the first account's data.
5. Configure and run instrument/screener ingestion as required by the feature set. A successful deployment does not mean the security master or financial screener index is populated.
6. Test signup email/password recovery, AI (only if enabled), and each live data provider independently. Document unavailable integrations rather than treating fallback data as live.

### 5. Important operational caveats

- Render's filesystem and process memory are not durable databases. Supabase must be configured and migrations verified before relying on private data, research persistence, or historical observations.
- The alert and news workers run in the API process. Avoid multiple backend replicas unless duplicate scheduling/ingestion has been addressed.
- Render cold starts/provider latency may affect initial requests; monitor logs and health after deploy.
- Configure production DNS/TLS through Vercel for the frontend. Use the Render-provided HTTPS domain for the API unless attaching a custom API domain.
- Do not enable AI or market providers until their keys are configured and smoke-tested. Never paste credentials into chat, commit them, or expose them through `NEXT_PUBLIC_` variables.

## Additional deployment references

- **Runtime:** Node.js `>= 22.0.0`
- **Package Manager:** npm `>= 10.0.0`
- **Database:** Supabase PostgreSQL instance (PostgREST API enabled)
- **Containerization:** Docker Engine `>= 24.0` with Docker Compose V2

### Environment variables

Copy `.env.example` to `backend/.env` and `frontend/.env.local`.

For Render + Vercel, use the platform-specific variable tables above. The generic production values are:

| Variable | Service | Description | Sample / Constraint |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Backend | Environment mode | `production` |
| `PORT` | Backend | Listening port | Supplied by Render; do not hard-code |
| `FRONTEND_URL` | Backend | Production frontend origin | Exact Vercel origin |
| `CORS_ORIGIN` | Backend | Additional allowed origins | Exact HTTPS origins |
| `SUPABASE_URL` | Backend | Supabase project URL | `https://xxxxxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend | Supabase admin key | Server secret only |
| `NEXT_PUBLIC_API_URL` | Frontend | Backend origin (API paths include `/api/v1`) | `https://<service>.onrender.com` |

### Database migration deployment sequence

Migrations reside in `supabase/migrations/` ordered chronologically.

1. Connect to the Supabase project CLI or dashboard SQL editor.
2. Verify migration state against existing tables.
3. Apply the actual repository migration files in chronological order. See the current filenames in the deployment section above.
4. Confirm Row-Level Security (RLS) policies are active on all public schema tables.

---

### Native Node.js deployment

### Step 1: Install Dependencies
```bash
npm ci --include=dev
```

### Step 2: Build Shared Package, Backend & Frontend
```bash
npm run build -w @equitylensai/shared
npm run build -w @equitylensai/backend
npm run build -w @equitylensai/frontend
```

### Step 3: Start Services
```bash
# Start backend
npm run start -w @equitylensai/backend

# Start frontend (in separate process manager or runner)
npm run start -w @equitylensai/frontend
```

---

### Dockerized deployment

### Multi-Container Deployment via Docker Compose
```bash
# Build and run containers in detached mode
docker compose up -d --build

# Inspect container status
docker compose ps

# View unified logs
docker compose logs -f
```

---

### Post-deployment verification & smoke tests

Run the following checks immediately after rolling out a new release:

1. **Liveness Verification:**
   ```bash
   curl -I https://<render-service>.onrender.com/api/v1/health
   # Expected: HTTP 200 OK
   ```

2. **Readiness Verification:**
   ```bash
   curl https://<render-service>.onrender.com/api/v1/health/ready
   # Expected: {"status":"ready","checks":{"database":"connected",...}}
   ```

3. **Metrics Health Check:**
   ```bash
   curl https://<render-service>.onrender.com/api/v1/metrics
   # Expected: JSON object with 200 status codes and healthy latency
   ```

4. **Market Quote Smoke Test:**
   ```bash
   curl https://<render-service>.onrender.com/api/v1/stocks/RELIANCE/quote
   # Expected: HTTP 200 with provenance metadata
   ```

---

### Rollback & forward-fix procedures

- **Container Rollback:** If health checks fail during rollout, re-tag and launch the previous immutable Docker image tag:
  ```bash
  docker compose pull backend:<previous-tag>
  docker compose up -d --no-deps backend
  ```
- **Database Forward-Fix:** Do not drop tables or columns in production. If a migration needs alteration, author a new forward migration script rather than rolling back historical schema files.
