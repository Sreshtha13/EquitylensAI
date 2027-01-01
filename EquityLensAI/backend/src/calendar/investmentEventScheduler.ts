import { getEnv } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { registerShutdownTask } from '../utils/lifecycle.js';
import {
  investmentEventSyncService,
  type InvestmentEventSyncResult,
} from './investmentEventSyncService.js';

const RETRY_DELAYS_MS = [5_000, 15_000, 45_000];

class InvestmentEventScheduler {
  private timer: NodeJS.Timeout | null = null;
  private retryTimer: NodeJS.Timeout | null = null;
  private intervalMs = 24 * 60 * 60 * 1000;
  private isRunning = false;
  private isSyncing = false;
  private lastResult: InvestmentEventSyncResult | null = null;
  private lastRunAt: string | null = null;
  private lastSuccessAt: string | null = null;
  private lastError: string | null = null;
  private consecutiveFailures = 0;

  start(intervalMs = 24 * 60 * 60 * 1000): void {
    if (this.isRunning) return;
    this.intervalMs = intervalMs;
    this.isRunning = true;
    logger.info({ intervalMs: this.intervalMs }, 'InvestmentEventScheduler started');

    registerShutdownTask('investment-event-scheduler', async () => {
      this.stop();
    });

    void this.runBackfill();
    this.timer = setInterval(() => {
      void this.runIncremental();
    }, this.intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.isRunning = false;
    this.isSyncing = false;
    logger.info('InvestmentEventScheduler stopped');
  }

  async runBackfill(): Promise<InvestmentEventSyncResult | null> {
    return this.runWithRetry('backfill', () => investmentEventSyncService.backfill());
  }

  async runIncremental(): Promise<InvestmentEventSyncResult | null> {
    return this.runWithRetry('incremental', () => investmentEventSyncService.syncIncremental());
  }

  private async runWithRetry(
    label: string,
    work: () => Promise<InvestmentEventSyncResult>,
  ): Promise<InvestmentEventSyncResult | null> {
    if (this.isSyncing) {
      logger.warn({ label }, 'Investment event sync already in progress; skipping overlap');
      return this.lastResult;
    }

    this.isSyncing = true;
    this.lastRunAt = new Date().toISOString();

    try {
      for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
        try {
          const result = await work();
          this.lastResult = result;
          this.lastSuccessAt = new Date().toISOString();
          this.lastError = null;
          this.consecutiveFailures = 0;
          logger.info({ label, result }, 'Investment event scheduled sync succeeded');
          return result;
        } catch (error) {
          this.consecutiveFailures += 1;
          this.lastError = error instanceof Error ? error.message : String(error);
          logger.error(
            { err: error, label, attempt: attempt + 1, consecutiveFailures: this.consecutiveFailures },
            'Investment event scheduled sync failed',
          );
          const delay = RETRY_DELAYS_MS[attempt];
          if (delay === undefined) break;
          await new Promise((resolve) => {
            this.retryTimer = setTimeout(resolve, delay);
          });
        }
      }
      return null;
    } finally {
      this.isSyncing = false;
      this.retryTimer = null;
    }
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      isSyncing: this.isSyncing,
      intervalMs: this.intervalMs,
      consecutiveFailures: this.consecutiveFailures,
      lastRunAt: this.lastRunAt,
      lastSuccessAt: this.lastSuccessAt,
      lastError: this.lastError,
      lastResult: this.lastResult,
      enabled: getEnv().INVESTMENT_CALENDAR_SYNC_ENABLED,
    };
  }
}

export const investmentEventScheduler = new InvestmentEventScheduler();
