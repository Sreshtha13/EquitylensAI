import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';
import { instrumentDataService } from '../services/instrumentDataService.js';

/** Persists a quote snapshot via provider fetch (no fabricated values). */
export async function runQuoteIngestion(job: IngestionJobRecord): Promise<IngestionRunResult> {
  const instrumentId = String(job.payload.instrumentId ?? job.instrumentId ?? '');
  if (!instrumentId) {
    throw new Error('Quote ingestion requires instrumentId');
  }
  const quote = await instrumentDataService.getQuote(instrumentId, job.payload.exchange as string | undefined);
  return {
    jobId: job.id,
    recordsAccepted: quote.price !== null ? 1 : 0,
    recordsRejected: quote.price === null ? 1 : 0,
    warnings: 0,
    metadata: { source: quote.source, freshness: quote.freshness, retrievedAt: quote.retrievedAt },
  };
}