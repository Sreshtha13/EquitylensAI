/**
 * Enqueues EOD observation batch + optional per-symbol historical jobs (service role required).
 *
 * Usage:
 *   npx tsx backend/scripts/enqueue-observation-backfill.ts
 *   npx tsx backend/scripts/enqueue-observation-backfill.ts --days 10 --batch 50
 */
import { loadEnv } from '../src/config/index.js';
import { financialDataJobProducer } from '../src/modules/financial-data/jobs/job-producer.service.js';

loadEnv();

const daysBack = Number(process.argv.find((a) => a.startsWith('--days='))?.split('=')[1] ?? 7);
const batchSize = Number(process.argv.find((a) => a.startsWith('--batch='))?.split('=')[1] ?? 25);

async function main(): Promise<void> {
  const job = await financialDataJobProducer.enqueueEodBatch(daysBack, batchSize);
  console.log(
    JSON.stringify(
      {
        ok: true,
        jobId: job.id,
        jobType: job.jobType,
        daysBack,
        batchSize,
        hint: 'Ensure FINANCIAL_DATA_WORKER_ENABLED=true on backend to process the queue',
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});