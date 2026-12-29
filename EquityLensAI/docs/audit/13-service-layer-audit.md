# EquityLensAI — Service Layer Audit

**Audit date:** 2026-12-29 (IST)  
**Mode:** Read-only code inspection. No production code modified.  
**Live provider calls:** **UNVERIFIED**.

---

## 1. Cross-cutting infrastructure

| Concern | Implementation | Gap |
|---------|----------------|-----|
| Persistence switch | `db/persistence.ts` — memory only when `NODE_ENV === 'test'` | Production still mirrors many writes into process `Map`s |
| PostgREST | `db/postgrest.ts` — service role, 10s timeout | No retry/backoff; callers rarely retry |
| Errors | `AppError` + `errorHandler` | `details` forwarded to clients |
| Logging | pino-style `logger` | Some fallbacks use empty `catch` |
| Transactions | None found (`BEGIN` / multi-statement RPC for business writes) | Partial writes possible |
| Cache | `MemoryCache` + `CacheManager` | Redis described in comments; `isRedisOperational` never true |
| Config | `config/env.ts` Zod | Market/Yahoo timeouts not env-driven; Gemini timeouts are |

---

## 2. Authentication (`services/authService.ts`, `requireAuth.ts`)

| Dimension | Finding |
|-----------|---------|
| Logic | Register/login/refresh/logout/recover via Supabase Auth REST; profile/preferences via `userRepository` |
| Validation | Zod at route |
| Timeout | Refresh/logout/recover use 10s abort; **signup and login fetches do not** |
| Fallback | Non-production signup can fall back to admin user create |
| Test | In-memory password store and mock tokens when `NODE_ENV === 'test'` |
| Errors | Mapped to `USER_ALREADY_EXISTS`, `INVALID_CREDENTIALS`, etc. |

**Recommended fix:** Add 10s timeouts to signup/login; keep response contracts.

---

## 3. Market data (`market/marketService.ts` and providers)

| Dimension | Finding |
|-----------|---------|
| Provider selection | NSE: Angel if configured, else Yahoo; then stale memory cache with `isStale` |
| History | Canonical `observationRepository` first if any rows exist; else providers |
| Caching | Quote TTL ~10–15s, stale window 60–90s; profile 24h; in-flight dedup maps |
| Retry | None at service layer |
| Timeout | Angel client 10–15s; **Yahoo `yahoo-finance2` client has no wrapper timeout** (`market/providers/yahoo/client.ts`) |
| Transform | Provider payloads → quote/history/profile; performance calculator |
| Logging | Angel quote failure logged then Yahoo; **overview Angel failure `catch {}` with no log** |
| DB write | Observation upsert `.catch(() => {})` — silent |

`portfolioService` / `portfolioValuationService` construct `new MarketService()` instead of the exported singleton, splitting in-flight coalescing.

**Recommended fix:** Yahoo timeout; log overview fallback; use singleton market service; keep stale-quote contract (`isStale`).

---

## 4. Instruments (`market/instruments/*`, canonical financial-data module)

| Dimension | Finding |
|-----------|---------|
| Master | In-memory instrument repository + search cache (process-local) |
| Canonical API | `instrumentDataService` prefers DB EOD observations, else `marketService` |
| Ingest | Startup `initializeInstruments()`; admin/user-triggered jobs |
| Corporate actions | DB table or announcement-derived list; announcement errors → empty array |

Search cache is not shared across instances.

---

## 5. Financial statements and metrics (`financial/financialService.ts`)

| Dimension | Finding |
|-----------|---------|
| Provider | **Yahoo only** (`yahooFinancialProvider`) |
| Fallback | Stale `financialCache` (4h / 24h stale) |
| Transform | `normalizeRawFinancialData`; period alignment; ratio calculators; health score |
| Partial data | Missing Yahoo modules become null; empty cash-flow object may be synthesized |
| Timeout / retry | None beyond library defaults |
| Validation | Throws if no annual periods |

**Recommended fix:** Explicit Yahoo timeout; surface incomplete-module warnings in API `warnings` consistently (compare already has warnings).

Related: `valuationHistoryService.ts`, `segmentFinancialsService.ts` depend on the same financial/market stack.

---

## 6. Screener (`ai/screener/*`, screener controllers)

| Dimension | Finding |
|-----------|---------|
| Data | `financial_screener_metrics` / coverage tables; repository errors `SCREENER_DATA_UNAVAILABLE` |
| AI | Interpret + execute paths; 8KB body guard; AI rate limit |
| Persistence | Saved screens and runs, user-scoped |
| Dual API | Structured `/screener/run` vs `/ai/screener` |

Internal screener HTTP uses a 20s timeout (service comment/path in AI screener stack).

---

## 7. Comparison (`compare/services/*`)

| Dimension | Finding |
|-----------|---------|
| Logic | 2–5 companies; per-company profile/quote/analysis; partial failure → nulls + `warnings` |
| Peers | Industry/sector/market-cap matching |
| Saved | User-scoped repository, memory/DB hybrid pattern |
| AI | Shared `analyzeComparisonAi` behind two routes |

Shareholding metrics in compare may be null with disclaimer strings — honest unavailability.

---

## 8. Watchlists, favorites, users

Services filter by authenticated `userId`. `listWatchlistItems(watchlistId)` queries by watchlist id only; safe when callers first load the watchlist with `user_id`. Fragile if reused.

Watchlist news: sequential `getStockNews` per symbol, no concurrency cap.

---

## 9. News and announcements (`news/services/newsService.ts`)

| Dimension | Finding |
|-----------|---------|
| Read | DB first; empty first page may fetch Google RSS / NSE, normalize, save |
| Failure | Proactive fetch failure → warn + **empty feed** |
| Summarize | Gemini; public HTTP |
| Ingest job | `news/jobs/ingestionJob.ts` process-local `isIngesting` |
| Providers | Fetch timeouts ~8–10s |

**Recommended fix:** Do not hide provider outage as empty success without a status flag (status endpoint exists separately).

---

## 10. AI research, copilot, documents

| Dimension | Finding |
|-----------|---------|
| Gemini client | Timeout `GEMINI_TIMEOUT_MS`; retries `GEMINI_MAX_RETRIES`; gated by `AI_RESEARCH_ENABLED` + key |
| News summarizer | Requires `GEMINI_API_KEY`; does **not** check `AI_RESEARCH_ENABLED` the same way as the main client |
| Copilot retrieval | Aggregates market, financials, risk, news, docs; failures become `limitations` |
| Orchestrator | Session/messages in DB outside test |
| Documents | PDF-only, 10MB, `%PDF` magic; private storage; extraction persisted |
| Research workbench | Template assembly, evidence gate, PDF/CSV export |

Copilot analysis products (`quarterly`, `news`, `explain`) use Gemini; `bull-bear` / `peers` / `risk` are more deterministic but still authenticated.

---

## 11. Risk (`risk/*`)

Evaluation pulls financials, paginated announcements (break on error), optional valuation history. Persist failures of `DATABASE_NOT_CONFIGURED` can return in-memory flags. Public `evaluate` endpoint.

---

## 12. Valuation (`valuation/service.ts`)

Deterministic DCF / PE / PB / EV-EBITDA / peers. Create model + snapshot are sequential writes without a transaction. Repository: memory in test, multi-table PostgREST in production.

---

## 13. Portfolio core (`portfolio/services/portfolioService.ts` and valuation)

| Dimension | Finding |
|-----------|---------|
| Ledger | Transactions drive holdings; FIFO-style accounting in accounting service |
| Quotes | Concurrent per holding; failure → `currentPrice: null`, freshness unavailable |
| FX | `currencyService`; statuses VERIFIED/STALE/UNAVAILABLE/INVALID |
| Import | Preview/confirm; **import batches saved only in `memoryPhase5Store`** |
| Repository | Maps snake_case DB rows for portfolios/transactions |

Memory-then-DB write on create: if PostgREST fails after `Map.set`, process memory diverges.

---

## 14. Portfolio intelligence and calendar (Phase 5)

| Service | Finding |
|---------|---------|
| XIRR / TWR engines | Deterministic math over cash flows |
| Risk report | Concentration, sector, broker, vol/beta/drawdown with limitations[] |
| Capital gains | FIFO + in-memory seeded tax rule `IN-CG-2024.1`; `tax_rule_versions` table not read |
| Dividends | Receipts built from ledger transactions; `dividend_events` / `dividend_receipts` tables unused on list path |
| Brokers | Create/list/delete; list may return unmapped DB rows |
| Calendar ingest | Corporate actions + announcements → `upsertInvestmentEvent` |
| Subscriptions | Read DB if configured; **write memory only** |
| Reminders | **Memory only**; no delivery worker |

This is the largest service-layer correctness gap for Phase 5: HTTP APIs exist, durable tables exist, several repository methods never touch those tables.

**Recommended fix:** Implement PostgREST paths with the same mapping style as `portfolioRepository.ts`. Keep HTTP contracts.

---

## 15. Alerts and notifications

| Dimension | Finding |
|-----------|---------|
| Evaluation | Loads **all** enabled rules; sequential per symbol; quote/financial miss → debug log, rule may not fire |
| Dedup | Process memory `eventsByDedupKey` before DB; DB ignore-duplicates; if DB returns empty, code still reports `created: true` |
| Notify | `notificationRepository.createNotification` in-app |
| Email/push | Preferences exist; **no Resend usage in `src/`** |
| Scheduler | 60s, process-local single-flight |

---

## 16. Administration / financial-data quality

Quality services: stale data, duplicate detection, quote reconciliation (optional flag; failure returns `SKIPPED` with empty catch), provider health aggregate. Admin controller lists jobs and enqueues producer jobs. No business-layer admin check.

---

## 17. Mutual funds

No fund-master, NAV, or AMFI service. Tax rule seed mentions equity/debt mutual fund classification notes only. Portfolio `instrument_kind` can store `mutual_fund` without pricing support equivalent to equity quotes.

---

## 18. Caching, retry, timeout scorecard

| Component | Cache | Retry | Timeout |
|-----------|-------|-------|---------|
| Market quotes | Yes, memory | No | Angel yes; Yahoo **no** |
| Financials | Yes, memory | No | Yahoo **no** |
| Gemini | No response cache | Yes | Yes |
| PostgREST | No | No | 10s |
| News HTTP | DB | No | ~8–10s |
| Auth verify | No | No | 10s |
| Auth login/signup | No | No | **missing** |
| Rate limiters | In-memory counters | n/a | window 60s |

---

## 19. Prioritized service-layer fixes (no API removal)

1. Persist Phase 5 subscriptions, reminders, import batches, dividend events; map DB rows.
2. Make alert event dedup DB-authoritative; fix `created: true` on ignored duplicate.
3. Add Yahoo and auth login/signup timeouts.
4. Stop swallowing observation upsert and overview fallback errors (log + metrics).
5. Use market service singleton in portfolio services.
6. Implement notification delivery or document email as unsupported in API responses.
7. Introduce Redis or accept single-instance cache semantics in ops docs.
8. Add DB transactions for valuation create+snapshot and alert event+notification where feasible.

Do not replace Yahoo/Angel adapters; wrap them.
