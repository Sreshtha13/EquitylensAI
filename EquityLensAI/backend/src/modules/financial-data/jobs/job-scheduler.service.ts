import { logger } from '../../../utils/logger.js';
import { financialDataJobProducer } from './job-producer.service.js';
import { getEnv } from '../../../config/index.js';

export class JobSchedulerService {
  private timers: ReturnType<typeof setInterval>[] = [];

  start(): void {
    const env = getEnv();
    if (!env.FINANCIAL_DATA_WORKER_ENABLED) return;

    if (env.FINANCIAL_DATA_SCHEDULE_STOCK_MASTER_MS > 0) {
      const t = setInterval(() => {
        void financialDataJobProducer.enqueueStockMasterSync().catch((err) => {
          logger.warn({ err }, 'Scheduled stock master sync enqueue failed');
        });
      }, env.FINANCIAL_DATA_SCHEDULE_STOCK_MASTER_MS);
      this.timers.push(t);
    }

    if (env.FINANCIAL_DATA_SCHEDULE_NEWS_MS > 0) {
      const t = setInterval(() => {
        void financialDataJobProducer
          .enqueue({ jobType: 'NEWS_SYNC', payload: { trigger: 'schedule' } })
          .catch((err) => {
            logger.warn({ err }, 'Scheduled news sync enqueue failed');
          });
      }, env.FINANCIAL_DATA_SCHEDULE_NEWS_MS);
      this.timers.push(t);
    }

    if (env.FINANCIAL_DATA_SCHEDULE_CORPORATE_ACTION_MS > 0) {
      const t = setInterval(() => {
        void financialDataJobProducer
          .enqueue({ jobType: 'CORPORATE_ACTION_SYNC', payload: {} })
          .catch((err) => {
            logger.warn({ err }, 'Scheduled corporate action sync enqueue failed');
          });
      }, env.FINANCIAL_DATA_SCHEDULE_CORPORATE_ACTION_MS);
      this.timers.push(t);
    }

    logger.info(
      {
        stockMasterMs: env.FINANCIAL_DATA_SCHEDULE_STOCK_MASTER_MS,
        newsMs: env.FINANCIAL_DATA_SCHEDULE_NEWS_MS,
        corporateActionMs: env.FINANCIAL_DATA_SCHEDULE_CORPORATE_ACTION_MS,
      },
      'Financial data job scheduler started',
    );
  }

  stop(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
  }
}

export const financialDataJobScheduler = new JobSchedulerService();