import { ingestInstruments } from '../../../market/instruments/ingestion.js';
import { AppError } from '../../../utils/appError.js';
import { financialDataProviderRegistry } from '../providers/provider.registry.js';
import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';

export async function runStockMasterIngestion(job: IngestionJobRecord): Promise<IngestionRunResult> {
  const adapter = financialDataProviderRegistry.getForCapability('stock_master');
  if (!adapter.isConfigured()) {
    throw new AppError('PROVIDER_UNAVAILABLE', `${adapter.providerCode} is not configured`, 503);
  }

  const result = await ingestInstruments();

  return {
    jobId: job.id,
    recordsAccepted: result.ingestedCount,
    recordsRejected: 0,
    warnings: 0,
    metadata: { providerCode: adapter.providerCode, action: 'angel_scrip_master_sync' },
  };
}