export const INGESTION_JOB_TYPES = [
  'STOCK_MASTER_SYNC',
  'HISTORICAL_PRICE_BACKFILL',
  'QUOTE_SNAPSHOT',
  'FINANCIAL_STATEMENT_SYNC',
  'SYMBOL_MAPPING_SYNC',
  'NEWS_SYNC',
  'ANNOUNCEMENT_SYNC',
  'CORPORATE_ACTION_SYNC',
  'SECTOR_CLASSIFICATION_SYNC',
  'EOD_OBSERVATION_BATCH',
] as const;

export type IngestionJobType = (typeof INGESTION_JOB_TYPES)[number];

export type IngestionJobRecord = {
  id: string;
  jobType: string;
  providerId: string | null;
  instrumentId: string | null;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  attemptCount: number;
  maxAttempts: number;
  payload: Record<string, unknown>;
  errorDetails: string | null;
  executionMetadata: Record<string, unknown>;
  scheduledFor: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EnqueueJobInput = {
  jobType: IngestionJobType;
  providerId?: string | null;
  instrumentId?: string | null;
  payload?: Record<string, unknown>;
  scheduledFor?: string | null;
  maxAttempts?: number;
};