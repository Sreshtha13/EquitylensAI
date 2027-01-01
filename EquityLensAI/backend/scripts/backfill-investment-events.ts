import { loadEnv } from '../src/config/index.js';
import { investmentEventSyncService } from '../src/calendar/investmentEventSyncService.js';
import { logger } from '../src/utils/logger.js';

loadEnv();

const result = await investmentEventSyncService.backfill();
logger.info(result, 'Investment event historical backfill finished');

if (result.errors > 0) {
  process.exitCode = 1;
}
