import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';
import { canonicalInstrumentRepository } from '../repositories/canonicalInstrumentRepository.js';

export async function runSectorClassificationIngestion(
  job: IngestionJobRecord,
): Promise<IngestionRunResult> {
  const instrumentId = String(job.payload.instrumentId ?? job.instrumentId ?? '');
  if (!instrumentId) throw new Error('sector-classification job requires instrumentId');

  const instrument = await canonicalInstrumentRepository.getById(instrumentId);
  const hasSector = Boolean(instrument.sector);
  return {
    jobId: job.id,
    recordsAccepted: hasSector ? 1 : 0,
    recordsRejected: 0,
    warnings: hasSector ? 0 : 1,
    metadata: { sector: instrument.sector, industry: instrument.industry },
  };
}