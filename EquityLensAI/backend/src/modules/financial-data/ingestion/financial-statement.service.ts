import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';
import { instrumentDataService } from '../services/instrumentDataService.js';

export async function runFinancialStatementIngestion(
  job: IngestionJobRecord,
): Promise<IngestionRunResult> {
  const instrumentId = String(job.payload.instrumentId ?? job.instrumentId ?? '');
  if (!instrumentId) throw new Error('financial-statement job requires instrumentId');

  const raw = await instrumentDataService.getFinancialStatements(
    instrumentId,
    job.payload.exchange as string | undefined,
  );

  const periodCount =
    (raw.quarterlyIncomeStatements?.length ?? 0) + (raw.incomeStatements?.length ?? 0);

  return {
    jobId: job.id,
    recordsAccepted: periodCount,
    recordsRejected: 0,
    warnings: 0,
    metadata: { symbol: raw.symbol, source: raw.source },
  };
}