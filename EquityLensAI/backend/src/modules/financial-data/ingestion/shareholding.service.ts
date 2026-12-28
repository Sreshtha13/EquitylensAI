import { shareholdingService } from '../services/shareholdingService.js';
import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';

export async function runShareholdingIngestion(
  job: IngestionJobRecord,
): Promise<IngestionRunResult> {
  const instrumentId = String(job.payload.instrumentId ?? job.instrumentId ?? '');
  await shareholdingService.getShareholding(instrumentId);
  return {
    jobId: job.id,
    recordsAccepted: 0,
    recordsRejected: 0,
    warnings: 0,
    metadata: {},
  };
}