# Phase 2 — Provider Adapter Architecture

**Status:** Stage 1 inventory + target layout  
**Target module:** `backend/src/modules/financial-data/providers/` (see ADR-002)

---

## 1. Capability matrix (verified in codebase)

| Capability | Angel One | Yahoo Finance | NSE announcements | BSE announcements | Google News RSS |
|---|:---:|:---:|:---:|:---:|:---:|
| Stock master | ✓ | — | — | — | — |
| Symbol mapping | ✓ (token) | ✓ | — | — | — |
| Quotes | ✓ (NSE primary) | ✓ (fallback, US) | — | — | — |
| Historical prices | ✓ (bounded) | ✓ (incl. MAX) | — | — | — |
| Quarterly / annual financials | — | ✓ (unofficial API) | — | — | — |
| Shareholding | — | — | — | — | — |
| Corporate announcements | — | — | ✓ | ✓ | — |
| Corporate actions (structured) | — | — | partial | partial | — |
| News | — | — | — | — | ✓ |
| Sector classification | ✓ (scrip fields) | partial | — | — | — |

**Legend:** ✓ implemented in repo today; partial = text announcements only, not split/bonus records; — = not integrated.

---

## 2. Current file locations (migrate, do not duplicate)

| Provider | Path | Config (`env.ts`) |
|---|---|---|
| Angel SmartAPI | `backend/src/market/providers/angel/` | `ANGEL_API_KEY`, `ANGEL_CLIENT_ID`, `ANGEL_PASSWORD`, `ANGEL_TOTP_SECRET` |
| Yahoo (market) | `backend/src/market/providers/yahoo/` | (none) |
| Yahoo (financial) | `backend/src/financial/providers/yahooFinancialProvider.ts` | (none) |
| NSE announcements | `backend/src/news/providers/nseAnnouncementsProvider.ts` | HTTP public |
| BSE announcements | `backend/src/news/providers/bseAnnouncementsProvider.ts` | HTTP public |
| Google News | `backend/src/news/providers/googleNewsProvider.ts` | RSS |
| News registry | `backend/src/news/providers/registry.ts` | — |
| Unimplemented stub | `backend/src/market/providers/unimplementedProvider.ts` | — |

---

## 3. Target interfaces

### 3.1 Core types (`provider.types.ts`)

- `ProviderCapability` enum matching spec §5 (stock_master, quotes, …).
- `ProviderContext`: request id, timeout, rate-limit bucket.
- `ProviderResult<T>`: `data | ProviderError` — never empty success on failure.

### 3.2 `FinancialDataProvider` (`provider.interface.ts`)

```typescript
// Illustrative — implement in Stage 3
export interface FinancialDataProvider {
  readonly code: string;
  capabilities(): ProviderCapability[];
  health(): Promise<ProviderHealth>;
  // Capability-gated methods throw ProviderCapabilityError if unsupported
}
```

Split into focused capability interfaces (quotes, history, financials) so NSE announcement provider does not implement `getQuote`.

### 3.3 Registry (`provider.registry.ts`)

- Load active rows from `data_providers` table (Stage 2) merged with env-based `isConfigured()`.
- Priority order: Angel before Yahoo for NSE quotes (current `marketService` behavior).

### 3.4 Factory (`provider.factory.ts`)

- Instantiate singleton adapters; inject HTTP clients and logger.

### 3.5 Health (`provider-health.service.ts`)

- Aggregate: last success/failure per capability, rate-limit state, credential validity (Angel login).
- Expose via extended `GET /api/v1/data/providers` and admin endpoints.

---

## 4. Cross-cutting adapter requirements

| Concern | Current behavior | Phase 2 hardening |
|---|---|---|
| Authentication | Angel TOTP session in `angel/client.ts` | Centralize token refresh; surface `provider_unavailable` |
| Timeouts | Provider clients use fetch | Configurable per provider in `data_providers.configuration` |
| Rate limits | `middleware/rateLimit.ts` (API); `aiRateLimit` for Gemini | Provider-level backoff; respect Yahoo implicit limits |
| Errors | `AppError` / 502 market errors | Structured `ProviderErrorCode` in module |
| Logging | Pino structured logs | Add `providerId`, `capability`, `latencyMs` |
| Secrets | Env only | Never persist in `configuration` jsonb |

---

## 5. Provider access limitations (no mock data)

| Provider | Limitation | Phase 2 action |
|---|---|---|
| Angel One | Requires broker API agreement; session expires; TOTP | Document in ops runbook; health shows `configured: false` without creds |
| Yahoo Finance | Unofficial endpoints; rate limits; delayed data | Tag `freshness: delayed`; no fabrication on failure |
| NSE/BSE HTTP | Scraping/HTML fragility; no SLA | Ingest errors recorded in `ingestion_jobs`; partial feeds OK |
| Shareholding / BSE fundamentals | No integrated licensed API in repo | **BLOCKED** until credentials; return explicit unavailable |
| Real-time NSE | Angel is broker feed, not exchange direct | Do not label `live` unless provider confirms |

---

## 6. Reconciliation policy (draft)

1. **Quotes:** Angel > Yahoo for NSE equities when Angel `configured` and session valid.
2. **EOD history:** Prefer persisted `market_observations` after ingest; provider fetch fills gaps.
3. **Conflicts:** Store both provider rows with `quality_status: CONFLICTED`; do not overwrite silently.
4. **Financial statements:** Single provider (Yahoo) until second source added; reconciliation WS5-04.

Document final policy in `docs/phase-2/06-data-quality.md` during Stage 5.

---

## 7. Environment variables (reference)

See audit §10 and `backend/src/config/env.ts`. Phase 2 additions (planned):

- `FINANCIAL_DATA_JOB_WORKER_ENABLED`
- `FINANCIAL_DATA_INGEST_CONCURRENCY`
- Per-job cron vars for EOD / instrument master / news

---

## 8. Stage 3 exit criteria

- [ ] All existing provider tests pass after relocate to module  
- [ ] New adapter unit tests: auth failure, timeout, invalid JSON, rate limit  
- [ ] Research/screener/import graph contains **no** direct `fetch` to Angel/Yahoo outside providers  
- [ ] `provider-health.service` integrated with health dependencies endpoint