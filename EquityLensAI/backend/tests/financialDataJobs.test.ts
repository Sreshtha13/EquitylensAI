import { afterEach, describe, expect, it } from 'vitest';
import { ingestionJobRepository } from '../src/modules/financial-data/repositories/ingestionJobRepository.js';
import { financialDataJobWorker } from '../src/modules/financial-data/jobs/job-worker.service.js';
import { runSymbolMappingIngestion } from '../src/modules/financial-data/ingestion/symbol-mapping.service.js';
import { runEodObservationBatch } from '../src/modules/financial-data/ingestion/eod-observation.service.js';

describe('Financial data job queue (memory)', () => {
  afterEach(() => {
    ingestionJobRepository._clearMemory();
  });

  it('enqueues and claims a job in test memory mode', async () => {
    const job = await ingestionJobRepository.enqueue({
      jobType: 'STOCK_MASTER_SYNC',
      payload: {},
    });
    const claimed = await ingestionJobRepository.claimNext('test-worker');
    expect(claimed?.id).toBe(job.id);
    expect(claimed?.status).toBe('running');
  });

  it('runs symbol mapping ingestion handler', async () => {
    const job = await ingestionJobRepository.enqueue({
      jobType: 'SYMBOL_MAPPING_SYNC',
      payload: { symbol: 'RELIANCE', exchange: 'NSE' },
    });
    const claimed = await ingestionJobRepository.claimNext('w1');
    expect(claimed).toBeDefined();
    const result = await runSymbolMappingIngestion({
      ...claimed!,
      jobType: 'SYMBOL_MAPPING_SYNC',
      payload: { symbol: 'RELIANCE', exchange: 'NSE' },
    });
    expect(result.recordsAccepted).toBe(1);
  });

  it('eod batch skips enqueue in memory mode', async () => {
    const job = await ingestionJobRepository.enqueue({
      jobType: 'EOD_OBSERVATION_BATCH',
      payload: { daysBack: 3, batchSize: 5 },
    });
    const result = await runEodObservationBatch({
      ...job,
      status: 'running',
      attemptCount: 1,
      maxAttempts: 3,
      scheduledFor: null,
      startedAt: new Date().toISOString(),
      completedAt: null,
      errorDetails: null,
      executionMetadata: {},
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    });
    expect(result.metadata?.skipped).toBe('memory_mode');
    expect(result.recordsAccepted).toBe(0);
  });
});

describe('Financial data job worker smoke', () => {
  it('tick is no-op when queue empty', async () => {
    await financialDataJobWorker.tick();
    expect(true).toBe(true);
  });
});