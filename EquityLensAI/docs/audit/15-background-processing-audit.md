# EquityLensAI — Background Processing Audit

**Date:** 2026-12-30  
**Companion:** [11-backend-api-audit.md](./11-backend-api-audit.md)

Scheduling primitives: in-process `setInterval`. No Redis, BullMQ, or `node-cron`. Durable queue: Postgres `ingestion_jobs` plus RPCs `claim_next_ingestion_job` and `complete_ingestion_job`.

Workers were **not** observed processing jobs live in this pass. Findings are from source, migrations, and server startup code. Live `GET /news/status` after backend start returned `status: idle`, `lastRunAt: null`.

---

## 1. Startup wiring

| Component | When | File |
|---|---|---|
| Instrument hydrate | Every boot | `server.ts` `initializeInstruments()` |
| Alert scheduler | `NODE_ENV !== 'test'`, 60s | `server.ts` |
| Financial-data worker + scheduler | Only if `FINANCIAL_DATA_WORKER_ENABLED` | `server.ts` |
| Default worker flag | `false` | `config/env.ts` |
| Default schedule intervals | `0` (disabled) | `config/env.ts` |

If the worker flag is false, jobs enqueued by admin or instrument ingest APIs stay pending.

---

## 2. Durable ingestion queue

### Job creation

`ingestionJobRepository.enqueue` inserts `ingestion_jobs`. Producers:

- Admin stock-master and EOD batch
- `POST /instruments/:id/ingest/historical-prices`
- Scheduler: stock master, `NEWS_SYNC`, `CORPORATE_ACTION_SYNC`
- EOD batch fans out `HISTORICAL_PRICE_BACKFILL`
- CLI `scripts/enqueue-observation-backfill.ts`

Handlers exist without a default producer/schedule: `QUOTE_SNAPSHOT`, `SECTOR_CLASSIFICATION_SYNC`, `SYMBOL_MAPPING_SYNC`, `ANNOUNCEMENT_SYNC`. `enqueueFinancialStatementSync` is defined and unused by controllers.

### Claim / lock

`claim_next_ingestion_job`:

- Selects `status = 'pending'`
- `FOR UPDATE SKIP LOCKED`
- Sets `running`, `locked_by`, increments `attempt_count`

The 15-minute `locked_at` predicate is applied only to **pending** rows. A crashed worker leaves `running` jobs unreclaimable.

### Retry and backoff

Worker `tick`: on handler throw, if `attemptCount < maxAttempts`, complete as `pending` with `scheduledFor` from exponential backoff + jitter (`job-retry.service.ts`). Else `failed`. Missing handler → `failed`.

Retry schedule migration: `20261229120000_ingestion_job_retry_schedule.sql`.

### Failed jobs

Terminal `failed` remains in table. Admin list can read jobs if the caller is authenticated.

### Duplicate prevention

Scheduler `enqueue` has no “one pending job per type” guard. Repeated intervals insert additional rows.

### Multi-instance

`SKIP LOCKED` allows multiple workers to claim different jobs. Safe for claim. Scheduler on every instance would duplicate enqueue if enabled everywhere.

Worker `tick` has no in-flight guard; overlapping intervals can run concurrent handlers in one process.

### Restart recovery

Process restart starts polling again. It does **not** reset abandoned `running` jobs. **P0.**

### Shutdown

`stop()` clears the interval. In-flight handler is not drained.

---

## 3. Financial-data worker checklist

| Requirement | Status |
|---|---|
| Job creation | Implemented |
| Job scheduling | Implemented, default off |
| Worker execution | Implemented, default off |
| Job locking | Implemented for pending claim |
| Retry and backoff | Implemented |
| Failed job handling | Implemented |
| Restart recovery | **Broken for `running`** |
| Duplicate job prevention | **Missing** |
| Multi-instance safety | Claim safe; schedule/enqueue not leader-elected |

---

## 4. Alert evaluation loop

| Requirement | Status |
|---|---|
| Creation | Rules created via API |
| Scheduling | 60s `setInterval` on every non-test API process |
| Execution | `evaluateAll()` |
| Locking | Process-local `isEvaluating` |
| Retry | Next interval after failure; no backoff |
| Failed handling | Log + metrics |
| Restart recovery | Timer starts on boot |
| Duplicate events | `deduplication_key` unique / ignore-duplicates |
| Multi-instance | **Every replica evaluates every 60s** |

`POST /alerts/evaluate` runs the same global evaluation.

`createEvent` may report `created: true` even when ignore-duplicates returns empty (`alertRepository.ts`).

News ingest, if it inserts rows, can trigger `alertScheduler.runEvaluation()`.

---

## 5. Legacy news ingestion manager

| Requirement | Status |
|---|---|
| Creation | On `POST /news/ingest` or `NEWS_SYNC` handler |
| Scheduling | Not started on boot |
| Execution | Sequential providers |
| Locking | In-memory `isIngesting` |
| Retry | None at manager level |
| Failed handling | Per-provider catch; `news_ingestion_runs` |
| Restart recovery | Flags reset; live status idle after start |
| Duplicates | Content dedup on save |
| Multi-instance | Unsafe; no DB lease |

Two histories exist: `news_ingestion_runs` and `ingestion_jobs`.

---

## 6. Instrument master ingest

| Path | Mode |
|---|---|
| Boot | Hydrate from DB/disk |
| `POST /stocks/ingest` | Synchronous in request |
| `STOCK_MASTER_SYNC` job | Async queue |
| CLI | `npm run ingest:instruments` |

Module-level `isIngesting` prevents re-entry in one process only.

Live `GET /stocks/ingest/status`: `isIngesting: false`, `totalInstruments: 1020`, `lastIngestedAt: null`.

---

## 7. Calendar

| Requirement | Status |
|---|---|
| Event ingest | On-demand public GET; no scheduler |
| Live events | December 2026 list empty |
| Subscriptions | API exists |
| Reminders | Stored `delivered: false` |
| Reminder worker | **None** |
| Locking / retry / multi-instance | N/A |

---

## 8. Market cache

No background refresh job. TTL / stale-while-revalidate on read. Redis stub always non-operational. Per-process cache; no cross-instance invalidation.

---

## 9. Findings

### P0

**BG-001 Crashed jobs remain `running`**

| Field | Detail |
|---|---|
| Component | `claim_next_ingestion_job` |
| File | `supabase/migrations/20261228140000_ingestion_job_rpc.sql` |
| Problem | Claim filter is `status = 'pending'`. Stale `locked_at` never reclaims `running`. |
| Expected | After lease expiry, another worker can claim the job. |
| Actual | Restart recovery incomplete. |
| Priority | P0 |
| Recommended fix | Also select `running` rows with expired `locked_at`. Keep SKIP LOCKED. |

**BG-002 Worker and schedules default off**

| Field | Detail |
|---|---|
| Component | Financial-data pipeline |
| File | `env.ts`, `server.ts` |
| Problem | Enqueued jobs never run unless env enables worker and intervals. |
| Expected | Documented production defaults, or explicit ops enablement with readiness failing when jobs stall. |
| Actual | Defaults disabled. Readiness does not require the financial worker. |
| Priority | P0 |
| Recommended fix | Keep safe defaults if desired, but fail readiness when pending jobs age past SLA, and document required env. |

**BG-003 Alert evaluation on every instance**

| Field | Detail |
|---|---|
| Component | `alertScheduler` |
| File | `server.ts`, `alertScheduler.ts` |
| Problem | No distributed lock. |
| Expected | One evaluator cluster-wide. |
| Actual | Each API process runs the 60s loop. Event dedup reduces duplicate rows, not duplicate work. |
| Priority | P0 |
| Recommended fix | Postgres advisory lock or leader lease. |

### P1

**BG-004 Dual news pipelines** — HTTP sync ingest vs `NEWS_SYNC` jobs.  
**BG-005 Scheduler can flood the queue** — no pending-per-type uniqueness.  
**BG-006 Overlapping worker ticks** — no `isTickRunning` guard.  
**BG-007 Calendar reminders never delivered.**  
**BG-008 News status idle after restart** — live `lastRunAt: null`; health can still look operational.  
**BG-009 Announcement feed 5 days stale** — no successful scheduled ingest observed; announcements last retrieved 2026-12-24.

### P2

**BG-010 No shared queue/cache** across instances.  
**BG-011 One job per poll** — slow drain.  
**BG-012 Unreachable job types** without custom enqueue.  
**BG-013 Shutdown does not drain.**  
**BG-014 Memory job store in tests** does not model abandoned `running` reclaim.  
**BG-015 Financial worker omitted from readiness.**

### P3

**BG-016 `setInterval` only** — no cron/timezone.  
**BG-017 No financial worker metrics** comparable to alerts/news.  
**BG-018 Parallel news run tables.**

---

## 10. Recommended fix order

1. Reclaim expired `running` jobs.  
2. Leader-lock alert evaluation.  
3. Define production worker/schedule env and readiness.  
4. Deduplicate scheduled enqueue.  
5. Move HTTP ingest to the queue; keep response compatibility.  
6. Add reminder dispatcher or stop creating reminders.  
7. Surface last successful news/announcement ingest in health.

Do not remove existing ingest HTTP routes until the queue path is the documented replacement and clients have migrated.
