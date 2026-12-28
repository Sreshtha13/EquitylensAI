# Phase 2 — Background Processing

**Status:** Pending Stage 6 implementation  

Planned content: PostgreSQL job queue schema, worker startup, retry/backoff, distributed locking, graceful shutdown.

**Reuse today:** `server.ts` alert scheduler, `news/jobs/ingestionJob.ts`, `docs/background-jobs-and-ingestion.md` (note doc/code drift on EOD and news timers).