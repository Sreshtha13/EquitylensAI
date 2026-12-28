import { ingestionManager } from '../../../news/jobs/ingestionJob.js';
import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';

export async function runNewsIngestion(_job: IngestionJobRecord): Promise<IngestionRunResult> {
  const summary = await ingestionManager.runIngestion();
  return {
    jobId: _job.id,
    recordsAccepted: (summary.newsInserted ?? 0) + (summary.announcementsInserted ?? 0),
    recordsRejected: 0,
    warnings: summary.duplicates ?? 0,
    metadata: summary,
  };
}