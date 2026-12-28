import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';
import { corporateActionService } from '../services/corporateActionService.js';

/** Lists structured corporate actions already stored (ingest from exchange parsers is future work). */
export async function runCorporateActionIngestion(
  job: IngestionJobRecord,
): Promise<IngestionRunResult> {
  const instrumentId = String(job.payload.instrumentId ?? job.instrumentId ?? '');
  if (!instrumentId) throw new Error('corporate-action job requires instrumentId');

  const actions = await corporateActionService.listForInstrument(instrumentId);
  return {
    jobId: job.id,
    recordsAccepted: actions.length,
    recordsRejected: 0,
    warnings: actions.length === 0 ? 1 : 0,
    metadata: { instrumentId },
  };
}