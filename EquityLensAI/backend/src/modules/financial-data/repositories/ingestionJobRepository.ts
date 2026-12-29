import { randomUUID } from 'node:crypto';
import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';
import { AppError } from '../../../utils/appError.js';
import type { EnqueueJobInput, IngestionJobRecord } from '../jobs/job-types.js';

type JobDbRow = {
  id: string;
  job_type: string;
  provider_id: string | null;
  instrument_id: string | null;
  status: IngestionJobRecord['status'];
  attempt_count: number;
  max_attempts: number;
  payload: Record<string, unknown>;
  error_details: string | null;
  execution_metadata: Record<string, unknown>;
  scheduled_for: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

const memoryJobs = new Map<string, IngestionJobRecord>();

function mapRow(row: JobDbRow): IngestionJobRecord {
  return {
    id: row.id,
    jobType: row.job_type,
    providerId: row.provider_id,
    instrumentId: row.instrument_id,
    status: row.status,
    attemptCount: row.attempt_count,
    maxAttempts: row.max_attempts,
    payload: row.payload ?? {},
    errorDetails: row.error_details,
    executionMetadata: row.execution_metadata ?? {},
    scheduledFor: row.scheduled_for,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class IngestionJobRepository {
  async enqueue(input: EnqueueJobInput): Promise<IngestionJobRecord> {
    const now = new Date().toISOString();
    const record: IngestionJobRecord = {
      id: randomUUID(),
      jobType: input.jobType,
      providerId: input.providerId ?? null,
      instrumentId: input.instrumentId ?? null,
      status: 'pending',
      attemptCount: 0,
      maxAttempts: input.maxAttempts ?? 5,
      payload: input.payload ?? {},
      errorDetails: null,
      executionMetadata: {},
      scheduledFor: input.scheduledFor ?? null,
      startedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      memoryJobs.set(record.id, record);
      return record;
    }

    const { data } = await postgrestRequest<JobDbRow[]>('ingestion_jobs', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: record.id,
        job_type: record.jobType,
        provider_id: record.providerId,
        instrument_id: record.instrumentId,
        status: record.status,
        max_attempts: record.maxAttempts,
        payload: record.payload,
        scheduled_for: record.scheduledFor,
      }),
    });

    const row = data?.[0];
    if (!row) {
      throw new AppError('PERSISTENCE_FAILED', 'Failed to enqueue ingestion job', 503);
    }
    return mapRow(row);
  }

  async claimNext(workerId: string): Promise<IngestionJobRecord | null> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      for (const job of memoryJobs.values()) {
        if (job.status !== 'pending' || job.attemptCount >= job.maxAttempts) continue;
        if (job.scheduledFor && new Date(job.scheduledFor).getTime() > Date.now()) continue;
        job.status = 'running';
        job.attemptCount += 1;
        job.startedAt = job.startedAt ?? new Date().toISOString();
        job.updatedAt = new Date().toISOString();
        memoryJobs.set(job.id, job);
        return { ...job };
      }
      return null;
    }

    const { data } = await postgrestRequest<JobDbRow[]>('rpc/claim_next_ingestion_job', {
      method: 'POST',
      body: JSON.stringify({ p_worker_id: workerId }),
    });

    const row = data?.[0];
    return row ? mapRow(row) : null;
  }

  async complete(
    jobId: string,
    status: 'completed' | 'failed' | 'cancelled' | 'pending',
    opts?: {
      errorDetails?: string;
      executionMetadata?: Record<string, unknown>;
      scheduledFor?: string | null;
    },
  ): Promise<IngestionJobRecord> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      const job = memoryJobs.get(jobId);
      if (!job) throw new AppError('JOB_NOT_FOUND', 'Ingestion job not found', 404);
      job.status = status;
      job.errorDetails = opts?.errorDetails ?? null;
      job.executionMetadata = opts?.executionMetadata ?? job.executionMetadata;
      job.scheduledFor =
        status === 'pending' ? (opts?.scheduledFor ?? job.scheduledFor) : null;
      job.completedAt = ['completed', 'failed', 'cancelled'].includes(status)
        ? new Date().toISOString()
        : job.completedAt;
      job.updatedAt = new Date().toISOString();
      memoryJobs.set(jobId, job);
      return { ...job };
    }

    const { data } = await postgrestRequest<JobDbRow | JobDbRow[]>('rpc/complete_ingestion_job', {
      method: 'POST',
      body: JSON.stringify({
        p_job_id: jobId,
        p_status: status,
        p_error_details: opts?.errorDetails ?? null,
        p_execution_metadata: opts?.executionMetadata ?? {},
        p_scheduled_for: status === 'pending' ? (opts?.scheduledFor ?? null) : null,
      }),
    });

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw new AppError('PERSISTENCE_FAILED', 'Failed to complete job', 503);
    }
    return mapRow(row);
  }

  async getById(jobId: string): Promise<IngestionJobRecord | null> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return memoryJobs.get(jobId) ?? null;
    }
    const { data } = await postgrestRequest<JobDbRow[]>(
      `ingestion_jobs?id=eq.${encodeURIComponent(jobId)}&limit=1`,
    );
    const row = data?.[0];
    return row ? mapRow(row) : null;
  }

  async listRecent(limit = 50): Promise<IngestionJobRecord[]> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return [...memoryJobs.values()]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit);
    }
    const { data } = await postgrestRequest<JobDbRow[]>(
      `ingestion_jobs?order=created_at.desc&limit=${limit}`,
    );
    return (data ?? []).map(mapRow);
  }

  /** Test helper */
  _clearMemory(): void {
    memoryJobs.clear();
  }
}

export const ingestionJobRepository = new IngestionJobRepository();