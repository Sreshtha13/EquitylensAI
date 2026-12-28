import type { IngestionJobRecord } from '../jobs/job-types.js';

export type IngestionRunResult = {
  jobId: string;
  recordsAccepted: number;
  recordsRejected: number;
  warnings: number;
  metadata: Record<string, unknown>;
};

export type IngestionHandler = (job: IngestionJobRecord) => Promise<IngestionRunResult>;