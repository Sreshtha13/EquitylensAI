import { hostname } from 'node:os';
import { logger } from '../../../utils/logger.js';
import { ingestionJobRepository } from '../repositories/ingestionJobRepository.js';
import { runHistoricalPriceIngestion } from '../ingestion/historical-price.service.js';
import { runStockMasterIngestion } from '../ingestion/stock-master.service.js';
import { runNewsIngestion } from '../ingestion/news.service.js';
import { runFinancialStatementIngestion } from '../ingestion/financial-statement.service.js';
import { runQuoteIngestion } from '../ingestion/quote.service.js';
import { runSymbolMappingIngestion } from '../ingestion/symbol-mapping.service.js';
import { runSectorClassificationIngestion } from '../ingestion/sector-classification.service.js';
import { runCorporateActionIngestion } from '../ingestion/corporate-action.service.js';
import { runEodObservationBatch } from '../ingestion/eod-observation.service.js';
import { nextRetryIso } from './job-retry.service.js';
import type { IngestionHandler } from '../ingestion/ingestion.types.js';
import type { IngestionJobType } from './job-types.js';

const HANDLERS: Partial<Record<IngestionJobType, IngestionHandler>> = {
  HISTORICAL_PRICE_BACKFILL: runHistoricalPriceIngestion,
  STOCK_MASTER_SYNC: runStockMasterIngestion,
  NEWS_SYNC: runNewsIngestion,
  ANNOUNCEMENT_SYNC: runNewsIngestion,
  FINANCIAL_STATEMENT_SYNC: runFinancialStatementIngestion,
  QUOTE_SNAPSHOT: runQuoteIngestion,
  SYMBOL_MAPPING_SYNC: runSymbolMappingIngestion,
  SECTOR_CLASSIFICATION_SYNC: runSectorClassificationIngestion,
  CORPORATE_ACTION_SYNC: runCorporateActionIngestion,
  EOD_OBSERVATION_BATCH: runEodObservationBatch,
};

export class JobWorkerService {
  private running = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly workerId: string;

  constructor(workerId = `${hostname()}-${process.pid}`) {
    this.workerId = workerId;
  }

  start(pollIntervalMs = 5000): void {
    if (this.running) return;
    this.running = true;
    this.timer = setInterval(() => {
      void this.tick();
    }, pollIntervalMs);
    logger.info({ workerId: this.workerId, pollIntervalMs }, 'Financial data job worker started');
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick(): Promise<void> {
    if (!this.running) return;
    const job = await ingestionJobRepository.claimNext(this.workerId);
    if (!job) return;

    const handler = HANDLERS[job.jobType as IngestionJobType];
    if (!handler) {
      await ingestionJobRepository.complete(job.id, 'failed', {
        errorDetails: `No handler for job type ${job.jobType}`,
      });
      return;
    }

    try {
      const result = await handler(job);
      await ingestionJobRepository.complete(job.id, 'completed', {
        executionMetadata: result,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown ingestion failure';
      const retry = job.attemptCount < job.maxAttempts;
      const retryAt = retry ? nextRetryIso(job.attemptCount) : null;
      await ingestionJobRepository.complete(job.id, retry ? 'pending' : 'failed', {
        errorDetails: message,
        executionMetadata: { retryScheduledFor: retryAt },
        scheduledFor: retryAt,
      });
      logger.warn({ jobId: job.id, err: error }, 'Ingestion job failed');
    }
  }
}

export const financialDataJobWorker = new JobWorkerService();