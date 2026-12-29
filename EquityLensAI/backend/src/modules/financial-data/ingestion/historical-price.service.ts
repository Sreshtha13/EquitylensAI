import { marketService } from '../../../market/marketService.js';
import { observationRepository } from '../../../market/observations/observationRepository.js';
import { AppError } from '../../../utils/appError.js';
import { logger } from '../../../utils/logger.js';
import { canonicalInstrumentRepository } from '../repositories/canonicalInstrumentRepository.js';
import { canonicalMarketObservationRepository } from '../repositories/canonicalMarketObservationRepository.js';
import { dataProvenanceRepository } from '../repositories/dataProvenanceRepository.js';
import { dataProviderRepository } from '../repositories/dataProviderRepository.js';
import { dataQualityService } from '../quality/data-quality.service.js';
import { normalizeDailyCandle } from '../normalization/market-normalizer.js';
import { validateMarketObservation } from '../quality/market-observation-validator.js';
import { financialDataProviderRegistry } from '../providers/provider.registry.js';
import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';
import { reconcileEodCloseIfEnabled } from '../quality/quote-reconciliation.helper.js';

type HistoricalPayload = {
  instrumentId: string;
  exchange?: string;
  from: string;
  to: string;
};

export async function runHistoricalPriceIngestion(
  job: IngestionJobRecord,
): Promise<IngestionRunResult> {
  const payload = job.payload as HistoricalPayload;
  if (!payload.instrumentId || !payload.from || !payload.to) {
    throw new AppError('INGESTION_INVALID_PAYLOAD', 'Historical price job requires instrumentId, from, to', 400);
  }

  const adapter = financialDataProviderRegistry.getForCapability('historical_prices');
  if (!adapter.isConfigured()) {
    throw new AppError('PROVIDER_UNAVAILABLE', `${adapter.providerCode} is not configured`, 503);
  }

  const instrument = await canonicalInstrumentRepository.getById(payload.instrumentId);
  const listing = canonicalInstrumentRepository.pickListing(instrument, payload.exchange);

  const history = await marketService.getHistoricalPrices({
    symbol: listing.tradingSymbol,
    exchange: listing.exchange,
    interval: 'ONE_DAY',
    from: payload.from,
    to: payload.to,
  });

  const providers = await dataProviderRepository.listActive();
  const providerRow = providers.find((p) => p.providerCode === adapter.providerCode);
  if (!providerRow) {
    throw new AppError('PROVIDER_UNKNOWN', 'Provider not found in registry table', 503);
  }

  let accepted = 0;
  let rejected = 0;
  let warnings = 0;
  const canonicalRows: Parameters<
    typeof canonicalMarketObservationRepository.upsertBatch
  >[0] = [];

  for (const candle of history.candles) {
    const normalized = normalizeDailyCandle(candle, instrument.listings[0]?.exchange === 'US' ? 'USD' : 'INR');
    if (!normalized) {
      rejected += 1;
      continue;
    }
    const validation = validateMarketObservation(normalized);
    await dataQualityService.recordCheck({
      providerId: providerRow.id,
      validationType: 'market_observation',
      validationStatus:
        validation.status === 'passed'
          ? 'passed'
          : validation.status === 'warning'
            ? 'warning'
            : 'failed',
      severity: validation.issues[0]?.severity ?? 'info',
      validationResult: { issues: validation.issues, tradingDate: normalized.tradingDate },
      relatedEntityType: 'market_observation',
      relatedEntityId: payload.instrumentId,
    });

    if (validation.status === 'failed') {
      rejected += 1;
      continue;
    }
    if (validation.status === 'warning') warnings += 1;

    const qualityStatus =
      validation.status === 'passed' ? 'VALIDATED' : 'WARNING';

    canonicalRows.push({
      ...normalized,
      instrumentId: instrument.id,
      providerId: providerRow.id,
      exchange: listing.exchange,
      qualityStatus,
    });
    accepted += 1;
  }

  await observationRepository.upsertDailyObservations(
    listing.exchange,
    listing.tradingSymbol,
    history.candles,
    history.source,
  );

  await canonicalMarketObservationRepository.upsertBatch(canonicalRows);

  await dataProvenanceRepository.upsertSourceRecord({
    providerId: providerRow.id,
    sourceIdentifier: `history:${listing.exchange}:${listing.tradingSymbol}:${payload.from}:${payload.to}`,
    sourceTimestamp: history.retrievedAt,
    rawPayload: {
      symbol: listing.tradingSymbol,
      exchange: listing.exchange,
      candleCount: history.candles.length,
      source: history.source,
    },
    instrumentId: instrument.id,
    ingestionJobId: job.id,
    relatedEntityType: 'market_observation',
    relatedEntityId: instrument.id,
  });

  const lastCandle = history.candles[history.candles.length - 1];
  if (lastCandle?.close) {
    const eodReconciliation = await reconcileEodCloseIfEnabled({
      exchange: listing.exchange,
      symbol: listing.tradingSymbol,
      historySource: history.source,
      lastClose: lastCandle.close,
    });
    if (eodReconciliation === 'CONFLICTED') {
      warnings += 1;
    }
  }

  logger.info(
    { jobId: job.id, accepted, rejected, warnings, provider: adapter.providerCode },
    'Historical price ingestion finished',
  );

  return {
    jobId: job.id,
    recordsAccepted: accepted,
    recordsRejected: rejected,
    warnings,
    metadata: { symbol: listing.tradingSymbol, exchange: listing.exchange, source: history.source },
  };
}