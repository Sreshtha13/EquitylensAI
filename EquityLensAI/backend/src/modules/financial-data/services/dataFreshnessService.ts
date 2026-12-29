import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';
import { instrumentDataService } from './instrumentDataService.js';
import type { InstrumentFreshnessSnapshot } from '../types.js';
import { AppError } from '../../../utils/appError.js';
import { staleDataService } from '../quality/stale-data.service.js';
import { financialStatementRepository } from '../repositories/financialStatementRepository.js';

type ObservationRow = { ingested_at: string; quality_status: string };

export class DataFreshnessService {
  async getInstrumentFreshness(instrumentId: string): Promise<InstrumentFreshnessSnapshot> {
    const checkedAt = new Date().toISOString();
    let quoteStatus: InstrumentFreshnessSnapshot['overallStatus'] = 'missing';
    let quoteFreshness: 'current' | 'delayed' | 'stale' | 'missing' | 'conflicted' = 'missing';
    let lastQuoteAt: string | null = null;

    try {
      const quote = await instrumentDataService.getQuote(instrumentId);
      lastQuoteAt = quote.retrievedAt;
      if (quote.freshness === 'live') {
        quoteStatus = 'current';
        quoteFreshness = 'current';
      } else if (quote.freshness === 'delayed') {
        quoteStatus = 'delayed';
        quoteFreshness = 'delayed';
      } else if (quote.isStale) {
        quoteStatus = 'stale';
        quoteFreshness = 'stale';
      } else {
        quoteStatus = 'delayed';
        quoteFreshness = 'delayed';
      }
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 502) {
        quoteStatus = 'provider_unavailable';
        quoteFreshness = 'missing';
      }
    }

    let lastObservationAt: string | null = null;
    if (!shouldUseMemoryPersistence() && isDurableStoreConfigured()) {
      const { data } = await postgrestRequest<ObservationRow[]>(
        `market_observations?instrument_id=eq.${encodeURIComponent(instrumentId)}&order=ingested_at.desc&limit=1&select=ingested_at,quality_status`,
      );
      lastObservationAt = data?.[0]?.ingested_at ?? null;
    }

    const lastFinancialAt = await financialStatementRepository.latestIngestedAt(instrumentId);

    const observationStatus = staleDataService.classifyDataset(
      'market_observations',
      lastObservationAt,
    );
    const financialStatus = staleDataService.classifyDataset(
      'financial_statements',
      lastFinancialAt,
    );

    return {
      instrumentId,
      overallStatus: quoteStatus,
      datasets: [
        {
          dataset: 'live_quote',
          status: quoteFreshness,
          lastSuccessfulIngestionAt: lastQuoteAt,
          sourceProviderCode: null,
        },
        {
          dataset: 'market_observations',
          status: observationStatus === 'current' ? 'current' : observationStatus,
          lastSuccessfulIngestionAt: lastObservationAt,
          sourceProviderCode: null,
        },
        {
          dataset: 'financial_statements',
          status: financialStatus === 'current' ? 'current' : financialStatus,
          lastSuccessfulIngestionAt: lastFinancialAt,
          sourceProviderCode: 'yahoo_finance',
        },
      ],
      checkedAt,
    };
  }
}

export const dataFreshnessService = new DataFreshnessService();