import { loadEnv } from './config/index.js';
import { createApp } from './app.js';
import { dbClient } from './db/index.js';
import { logger } from './utils/logger.js';
import { registerShutdownTask, runShutdownTasks } from './utils/lifecycle.js';

import { initializeInstruments } from './market/instruments/ingestion.js';
import { alertScheduler } from './alerts/services/alertScheduler.js';
import { financialDataJobWorker } from './modules/financial-data/jobs/job-worker.service.js';
import { financialDataJobScheduler } from './modules/financial-data/jobs/job-scheduler.service.js';
import { investmentEventScheduler } from './calendar/investmentEventScheduler.js';

let env: ReturnType<typeof loadEnv>;
try {
  env = loadEnv();
} catch (error: unknown) {
  console.error(
    error instanceof Error ? error.message : 'Invalid environment configuration',
  );
  process.exit(1);
}

const app = createApp();

let shuttingDown = false;

async function startServer(): Promise<void> {
  await initializeInstruments();

  if (env.NODE_ENV !== 'test') {
    if (env.ALERT_SCHEDULER_ENABLED) {
      alertScheduler.start(env.ALERT_EVALUATION_INTERVAL_MS);
    }
    if (env.INVESTMENT_CALENDAR_SYNC_ENABLED) {
      investmentEventScheduler.start(env.INVESTMENT_CALENDAR_SYNC_INTERVAL_MS);
    }
    if (env.FINANCIAL_DATA_WORKER_ENABLED) {
      financialDataJobWorker.start(env.FINANCIAL_DATA_WORKER_POLL_MS);
      financialDataJobScheduler.start();
      registerShutdownTask('financial-data-worker', async () => {
        financialDataJobScheduler.stop();
        financialDataJobWorker.stop();
      });
    }
  }

  const listeningServer = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        nodeEnv: env.NODE_ENV,
        frontendUrl: env.FRONTEND_URL,
      },
      'EquityLensAI API listening',
    );
  });

  registerShutdownTask('http-server', () => {
    return new Promise<void>((resolve, reject) => {
      listeningServer.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  });

  registerShutdownTask('database', () => dbClient.disconnect());
}

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  logger.info({ signal }, 'Graceful shutdown started');

  try {
    await runShutdownTasks();
    logger.info('Graceful shutdown complete');
    process.exit(0);
  } catch (error) {
    logger.error({ error }, 'Graceful shutdown failed');
    process.exit(1);
  }
}

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'Unhandled promise rejection');
});

process.on('uncaughtException', (error) => {
  logger.error({ error }, 'Uncaught exception');
  void shutdown('uncaughtException');
});

void startServer().catch((error: unknown) => {
  logger.fatal(
    {
      errorName: error instanceof Error ? error.name : 'UnknownError',
      errorMessage: error instanceof Error ? error.message : String(error),
    },
    'EquityLensAI API startup failed',
  );
  process.exitCode = 1;
});
