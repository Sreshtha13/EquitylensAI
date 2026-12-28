import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';
import { canonicalInstrumentRepository } from '../repositories/canonicalInstrumentRepository.js';

/** Resolves canonical instrument identity for a symbol (no provider download). */
export async function runSymbolMappingIngestion(
  job: IngestionJobRecord,
): Promise<IngestionRunResult> {
  const symbol = String(job.payload.symbol ?? '');
  const exchange = job.payload.exchange as string | undefined;
  if (!symbol) throw new Error('symbol-mapping job requires payload.symbol');

  const found = await canonicalInstrumentRepository.findByListingSymbol(symbol, exchange);
  return {
    jobId: job.id,
    recordsAccepted: found ? 1 : 0,
    recordsRejected: found ? 0 : 1,
    warnings: 0,
    metadata: { instrumentId: found?.id ?? null },
  };
}