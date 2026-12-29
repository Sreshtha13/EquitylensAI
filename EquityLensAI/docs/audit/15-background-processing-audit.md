# EquityLensAI — Background Processing Audit

**Audit date:** 2026-12-29 (IST)  
**Mode:** Read-only. No production code modified.  
**Live multi-instance deploy:** **UNVERIFIED**.

Tests this pass: `financialDataJobs.test.ts` 5/5 pass (unit/repo behavior in test env). That does **not** prove production multi-replica scheduling.

---

## 1. What actually runs

| Component | Started from | Condition | Interval |
|-----------|--------------|-----------|----------|
| Alert scheduler | `server.ts` | `NODE_ENV !== 'test'` | 60s `setInterval` |
| Financial-data worker | `server.ts` | `FINANCIAL_DATA_WORKER_ENABLED` (default **false**) | Poll `FINANCIAL_DATA_WORKER_POLL_MS` (default 5s) |
| Financial-data scheduler | `server.ts` | Same flag | Stock master / news / corporate-action intervals; **0 disables** each |
| News ingestion manager | HTTP `POST /news/ingest` or `NEWS_SYNC` job | On demand | No cron in `server.ts` |
| Instrument init | `server.ts` `initializeInstruments()` | Always at boot | Once |
| Calendar reminder delivery | — | **Not implemented** | Reminders stored in memory only |
| Email/push dispatch | — | **Not implemented** | `notification_deliveries` unused by a sender in `src/` |
| Alert execution durability | Table `alert_execution_runs` exists | Scheduler keeps status **in memory** (`alertScheduler.getStatus()`) | Not written |

Graceful shutdown: SIGTERM/SIGINT run registered tasks (HTTP close, DB disconnect, worker/scheduler stop, alert scheduler stop). `uncaughtException` triggers shutdown. `unhandledRejection` is logged only.

---

## 2. Financial-data jobs

### 2.1 Creation

`financialDataJobProducer` inserts `ingestion_jobs` rows (or memory jobs in test). Admin HTTP and instrument backfill enqueue jobs. Scheduler `setInterval` enqueues without checking for an already-pending job of the same type.

**Gap JOB-001 (Medium):** No unique “one pending job per type” constraint. Duplicate scheduled jobs possible, especially with multiple replicas.

### 2.2 Worker execution

`JobWorkerService.tick()` claims **one** job per poll, dispatches `HANDLERS` by `jobType`, then `complete`.

Handled types: `HISTORICAL_PRICE_BACKFILL`, `STOCK_MASTER_SYNC`, `NEWS_SYNC`, `ANNOUNCEMENT_SYNC` (same news handler), `FINANCIAL_STATEMENT_SYNC`, `QUOTE_SNAPSHOT`, `SYMBOL_MAPPING_SYNC`, `SECTOR_CLASSIFICATION_SYNC`, `CORPORATE_ACTION_SYNC`, `EOD_OBSERVATION_BATCH`.

Unknown types are marked `failed` immediately.

**Gap JOB-002 (Medium):** `tick()` has no in-process mutex. Overlapping `setInterval` callbacks can run concurrent `claimNext` on one instance. Acceptable if claim is atomic in Postgres; **unsafe** for the in-memory claim path.

**Gap JOB-003 (Low):** Default production config leaves the worker **disabled**, so admin-enqueued jobs sit until a worker is enabled.

### 2.3 Locking and multi-instance safety

Production claim: SQL RPC `claim_next_ingestion_job` (`supabase/migrations/20261228140000_ingestion_job_rpc.sql`):

- `FOR UPDATE SKIP LOCKED`
- Sets `locked_at` / `locked_by`, increments `attempt_count`
- Reclaims locks older than **15 minutes**

This is the strongest background-processing control in the codebase.

Memory path (`ingestionJobRepository.claimNext`): synchronous Map scan — **not** multi-instance safe (test-only if `NODE_ENV=test`).

RPCs are revoked from `anon` / `authenticated`.

### 2.4 Retry and backoff

`job-retry.service.ts`: exponential backoff with jitter, clamped (order of 1s–300s). On handler failure, if `attemptCount < maxAttempts`, job returns to `pending` with `scheduled_for`. Otherwise `failed`.

**Gap JOB-004 (Low):** No dead-letter queue beyond `failed` status. Admin list API can inspect failures.

### 2.5 Failed jobs and restart recovery

| Scenario | Behavior |
|----------|----------|
| Handler throw | Retry or fail as above; `logger.warn` |
| Process kill while `running` | Lock reclaim after 15 minutes; no immediate startup reclaim |
| Worker disabled | Jobs remain pending |
| Unknown type | Immediate fail |

**Gap JOB-005 (Medium):** After crash, work pauses up to 15 minutes even if the lock holder is gone.

### 2.6 Duplicate prevention

Claim lock prevents two workers from running the **same row**. It does **not** prevent two rows for the same logical sync. News ingest inside a job still uses process-local `isIngesting`.

---

## 3. Scheduler (financial data)

`job-scheduler.service.ts` starts only when the worker flag is on. Each enabled interval calls `enqueue*` and logs enqueue failure.

**Gap JOB-006 (High for multi-instance):** Every replica with the flag enabled schedules independently. Combined with JOB-001, N replicas enqueue N copies per tick.

**Recommended fix:** Leader election, or DB advisory lock / “enqueue if no pending of type”, or run scheduler on a single worker process.

Schedule defaults of `0` mean many deployments never auto-sync unless operators set intervals.

---

## 4. Alert evaluation scheduler

| Check | Result |
|-------|--------|
| Creation | Implicit; no job table row per run |
| Scheduling | In-process 60s timer on **every** API instance (`server.ts`) |
| Execution | `alertEvaluationService.evaluateAll()` |
| Locking | `isEvaluating` **per process** only |
| Retry | Next interval; `consecutiveFailures` counted in memory |
| Failed run | Logged; thrown to caller if HTTP-triggered |
| Restart | Timer starts again; in-memory last summary lost |
| Duplicate prevention | Event `deduplicationKey` + memory map + DB ignore-duplicates |
| Multi-instance | **Not safe** — duplicate evaluations and duplicate upstream quote/news load |

HTTP `POST /api/v1/alerts/evaluate` invokes the same global run (any authenticated user).

News ingestion may fire-and-forget `alertScheduler.runEvaluation()` after inserts.

**Gap JOB-007 (High):** No distributed lock; `alert_execution_runs` unused.

**Gap JOB-008 (Medium):** Dedup is memory-first (`alertRepository.createEvent`). Two instances can both miss the memory key; DB unique/ignore-duplicates is the real backstop, but the code can still report `created: true` when the insert returns no row.

**Recommended fix:** Postgres advisory lock or claim row for evaluation; persist run records; restrict HTTP trigger; make dedup DB-first.

Within one process, overlapping ticks are skipped and the previous summary is returned.

---

## 5. News ingestion manager

| Check | Result |
|-------|--------|
| Trigger | Authenticated POST or `NEWS_SYNC` job |
| Concurrency | `isIngesting` boolean per process |
| Providers | Registry loop; per-provider errors recorded |
| Duplicates | Counted on save |
| Metrics | `metricsService.recordJobExecution` |
| Multi-instance | Two instances can ingest concurrently |
| Restart | In-memory last-run counters reset; DB news rows remain |

If already running, returns `success: false` with zero counts (HTTP still 200 envelope unless controller maps otherwise — controller returns the result object).

---

## 6. Calendar and reminders

`GET /calendar/events/ingest/:symbol` is a **synchronous request-path ingest**, not a queued job. Public. Writes via `upsertInvestmentEvent`.

Reminders: `createReminder` stores in `memoryPhase5Store` only. **No worker** marks `delivered` or sends notifications. Table `event_reminders` is unused by the repository write path.

**Gap JOB-009 (High for product):** Reminder feature cannot work across restart or multiple instances, and nothing delivers them.

---

## 7. Job locking scorecard

| Pipeline | Lock | Retry | Restart recovery | Duplicate job prevention | Multi-instance |
|----------|------|-------|------------------|--------------------------|----------------|
| Ingestion jobs (Postgres) | SKIP LOCKED + 15m stale | Exponential backoff | After 15m | Per row only | **Yes** for execution |
| Ingestion jobs (memory) | Map flag | Same retry helper | Process lifetime | Weak | **No** |
| Financial scheduler enqueue | None | Enqueue catch log | N/A | **No** | **No** |
| Alert scheduler | Process boolean | Next tick | Timer restart | Event dedup partial | **No** |
| News HTTP ingest | Process boolean | Manual retrigger | Counters lost | Content hash on save | **No** |
| Calendar ingest HTTP | None | Client retry | N/A | Event source unique key (if DB write succeeds) | Race possible |
| Reminder delivery | N/A | N/A | N/A | N/A | **Not built** |

---

## 8. Observability

- Alert and news jobs record `metricsService.recordJobExecution`.
- `GET /alerts/scheduler-status` returns **this process’s** memory status.
- `GET /admin/ingestion/jobs` lists durable jobs when DB configured.
- Public `/metrics` includes job failure snippets.

---

## 9. Recommended processing fixes (compatibility)

1. Keep ingestion claim RPC; add enqueue idempotency for scheduled types.
2. Run financial scheduler on one instance or take a DB lock before enqueue.
3. Add distributed lock + `alert_execution_runs` writes for alert evaluation.
4. On worker startup, reclaim stale `running` jobs immediately if lock holder is dead (or shorten 15m with heartbeat).
5. Persist and schedule reminder delivery; do not leave reminders memory-only.
6. Enable worker explicitly in deployment config when ingestion is required (`render.yaml` / env) — verify ops separately; this audit did not change deploy files.
7. Do not remove HTTP ingest triggers; gate them and optionally enqueue the same job types for async execution.

---

## 10. Verification still required in a real environment

- Two API replicas with worker enabled: confirm single claim and duplicate scheduled enqueues.
- Kill worker mid-job: measure reclaim delay.
- Confirm `FINANCIAL_DATA_WORKER_ENABLED` in the target environment (default false).
- Confirm reminder APIs after a process restart (expected empty today).
