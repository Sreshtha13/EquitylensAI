import { ingestionJobRepository } from '../repositories/ingestionJobRepository.js';
import type { EnqueueJobInput, IngestionJobRecord } from './job-types.js';

export class JobProducerService {
  enqueue(input: EnqueueJobInput): Promise<IngestionJobRecord> {
    return ingestionJobRepository.enqueue(input);
  }

  enqueueHistoricalBackfill(input: {
    instrumentId: string;
    exchange?: string;
    from: string;
    to: string;
  }): Promise<IngestionJobRecord> {
    return this.enqueue({
      jobType: 'HISTORICAL_PRICE_BACKFILL',
      instrumentId: input.instrumentId,
      payload: {
        instrumentId: input.instrumentId,
        exchange: input.exchange,
        from: input.from,
        to: input.to,
      },
    });
  }

  enqueueStockMasterSync(): Promise<IngestionJobRecord> {
    return this.enqueue({ jobType: 'STOCK_MASTER_SYNC', payload: {} });
  }
}

export const financialDataJobProducer = new JobProducerService();