import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';
import type { NormalizedMarketObservation } from '../normalization/market-normalizer.js';

export class CanonicalMarketObservationRepository {
  async upsertBatch(
    rows: Array<
      NormalizedMarketObservation & {
        instrumentId: string;
        providerId: string;
        exchange: string;
        qualityStatus: string;
      }
    >,
  ): Promise<number> {
    if (rows.length === 0) return 0;

    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return rows.length;
    }

    const payload = rows.map((r) => ({
      instrument_id: r.instrumentId,
      provider_id: r.providerId,
      exchange: r.exchange,
      observation_type: 'eod',
      timeframe: '1d',
      open: r.open,
      high: r.high,
      low: r.low,
      close: r.close,
      last_price: r.close,
      volume: r.volume ?? 0,
      source_timestamp: r.sourceTimestamp,
      ingested_at: new Date().toISOString(),
      currency: r.currency,
      quality_status: r.qualityStatus,
    }));

    const BATCH = 100;
    for (let i = 0; i < payload.length; i += BATCH) {
      await postgrestRequest(
        'market_observations?on_conflict=instrument_id,provider_id,exchange,observation_type,timeframe,source_timestamp',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(payload.slice(i, i + BATCH)),
        },
      );
    }
    return rows.length;
  }
}

export const canonicalMarketObservationRepository = new CanonicalMarketObservationRepository();