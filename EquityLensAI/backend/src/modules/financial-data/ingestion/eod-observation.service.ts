import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';
import { financialDataJobProducer } from '../jobs/job-producer.service.js';
import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';

/**
 * Enqueues per-instrument historical backfill for the last N days (batch cap).
 */
export async function runEodObservationBatch(job: IngestionJobRecord): Promise<IngestionRunResult> {
  const daysBack = Number(job.payload.daysBack ?? 5);
  const batchSize = Math.min(Number(job.payload.batchSize ?? 25), 100);

  if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
    return {
      jobId: job.id,
      recordsAccepted: 0,
      recordsRejected: 0,
      warnings: 0,
      metadata: { skipped: 'memory_mode' },
    };
  }

  const { data } = await postgrestRequest<Array<{ id: string }>>(
    `instruments?status=eq.active&order=updated_at.desc&limit=${batchSize}&select=id`,
  );

  const to = new Date().toISOString();
  const from = new Date(Date.now() - daysBack * 86400000).toISOString();
  let enqueued = 0;

  for (const row of data ?? []) {
    await financialDataJobProducer.enqueueHistoricalBackfill({
      instrumentId: row.id,
      from,
      to,
    });
    enqueued += 1;
  }

  return {
    jobId: job.id,
    recordsAccepted: enqueued,
    recordsRejected: 0,
    warnings: 0,
    metadata: { daysBack, batchSize, from, to },
  };
}