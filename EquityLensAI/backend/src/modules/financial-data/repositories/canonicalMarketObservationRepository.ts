import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';
import type { PriceCandle } from '@equitylensai/shared';
import type { NormalizedMarketObservation } from '../normalization/market-normalizer.js';

type EodRow = {
  source_timestamp: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  volume: number | null;
};

export class CanonicalMarketObservationRepository {
  async listEodSeries(input: {
    instrumentId: string;
    exchange: string;
    from: string;
    to: string;
  }): Promise<PriceCandle[]> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return [];
    }

    const fromIso = new Date(input.from).toISOString();
    const toIso = new Date(input.to).toISOString();

    const { data } = await postgrestRequest<EodRow[]>(
      `market_observations?instrument_id=eq.${encodeURIComponent(input.instrumentId)}` +
        `&exchange=eq.${encodeURIComponent(input.exchange)}` +
        `&observation_type=eq.eod&timeframe=eq.1d` +
        `&source_timestamp=gte.${encodeURIComponent(fromIso)}` +
        `&source_timestamp=lte.${encodeURIComponent(toIso)}` +
        `&order=source_timestamp.asc` +
        `&select=source_timestamp,open,high,low,close,volume`,
    );

    return (data ?? [])
      .filter((row) => row.close !== null && row.open !== null && row.high !== null && row.low !== null)
      .map((row) => ({
        timestamp: row.source_timestamp,
        open: Number(row.open),
        high: Number(row.high),
        low: Number(row.low),
        close: Number(row.close),
        volume: row.volume !== null ? Number(row.volume) : null,
        adjustedClose: null,
      }));
  }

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