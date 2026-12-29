import { marketService } from '../../../market/marketService.js';
import { financialService } from '../../../financial/financialService.js';
import { newsService } from '../../../news/services/newsService.js';
import type { AnnouncementCategory } from '@equitylensai/shared';
import type { CandleInterval } from '../../../market/types.js';
import { canonicalInstrumentRepository } from '../repositories/canonicalInstrumentRepository.js';
import { reconcileLiveQuoteIfEnabled } from '../quality/quote-reconciliation.helper.js';
import { historicalPriceAdjustmentService } from './historicalPriceAdjustmentService.js';
import { canonicalMarketObservationRepository } from '../repositories/canonicalMarketObservationRepository.js';
import type { HistoricalPrices, PriceCandle } from '@equitylensai/shared';
import type { CanonicalInstrument } from '../types.js';
import type { OhlcBar } from './historicalPriceAdjustmentService.js';

export type InstrumentHistoricalPrices = HistoricalPrices & {
  priceAdjustment?: {
    calculationVersion: string;
    factors: Array<{
      actionId: string;
      effectiveDate: string;
      factor: number;
      actionType: string;
    }>;
    rawAvailable: boolean;
  };
};

function candleToBar(candle: PriceCandle): OhlcBar {
  return {
    date: candle.timestamp.slice(0, 10),
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
    volume: candle.volume ?? undefined,
  };
}

function barToCandle(bar: OhlcBar): PriceCandle {
  return {
    timestamp: `${bar.date}T00:00:00.000Z`,
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
    volume: bar.volume ?? null,
    adjustedClose: bar.close,
  };
}

export class InstrumentDataService {
  async searchInstruments(params: {
    q: string;
    exchange?: string | undefined;
    limit: number;
    offset: number;
  }) {
    return canonicalInstrumentRepository.search(params);
  }

  async getInstrument(id: string): Promise<CanonicalInstrument> {
    return canonicalInstrumentRepository.getById(id);
  }

  async getHistoricalPrices(
    instrumentId: string,
    opts: {
      exchange?: string | undefined;
      interval: CandleInterval;
      from: string;
      to: string;
      adjustCorporateActions?: boolean | undefined;
    },
  ): Promise<InstrumentHistoricalPrices> {
    const instrument = await this.getInstrument(instrumentId);
    const listing = canonicalInstrumentRepository.pickListing(instrument, opts.exchange);

    const stored = await canonicalMarketObservationRepository.listEodSeries({
      instrumentId,
      exchange: listing.exchange,
      from: opts.from,
      to: opts.to,
    });

    const liveHistory: InstrumentHistoricalPrices =
      stored.length > 0
        ? {
            symbol: listing.tradingSymbol,
            exchange: listing.exchange,
            interval: opts.interval,
            fromDate: opts.from,
            toDate: opts.to,
            candles: stored,
            source: 'market_observations',
            retrievedAt: new Date().toISOString(),
          }
        : await marketService.getHistoricalPrices({
            symbol: listing.tradingSymbol,
            exchange: listing.exchange,
            interval: opts.interval,
            from: opts.from,
            to: opts.to,
          });

    if (!opts.adjustCorporateActions || liveHistory.candles.length === 0) {
      return liveHistory;
    }

    const bars = liveHistory.candles.map(candleToBar);

    const adjusted = await historicalPriceAdjustmentService.applyCorporateActions(
      instrumentId,
      bars,
    );

    return {
      ...liveHistory,
      candles: adjusted.candles.map(barToCandle),
      priceAdjustment: {
        calculationVersion: adjusted.calculationVersion,
        factors: adjusted.adjustmentFactors,
        rawAvailable: true,
      },
    };
  }

  async getQuote(instrumentId: string, exchange?: string) {
    const instrument = await this.getInstrument(instrumentId);
    const listing = canonicalInstrumentRepository.pickListing(instrument, exchange);
    const quote = await marketService.getQuote({
      symbol: listing.tradingSymbol,
      exchange: listing.exchange,
    });

    const reconciliation = await reconcileLiveQuoteIfEnabled({
      exchange: listing.exchange,
      symbol: listing.tradingSymbol,
      primarySource: quote.source,
      primaryPrice: quote.price,
    });

    return {
      ...quote,
      instrumentId,
      reconciliationStatus: reconciliation,
    };
  }

  async getFinancialStatements(instrumentId: string, exchange?: string) {
    const instrument = await this.getInstrument(instrumentId);
    const listing = canonicalInstrumentRepository.pickListing(instrument, exchange);
    return financialService.getStatements({
      symbol: listing.tradingSymbol,
      exchange: listing.exchange as 'NSE' | 'BSE',
    });
  }

  async getStockNews(
    instrumentId: string,
    exchange?: string,
    opts?: { limit?: number | undefined; page?: number | undefined },
  ) {
    const instrument = await this.getInstrument(instrumentId);
    const listing = canonicalInstrumentRepository.pickListing(instrument, exchange);
    return newsService.getStockNews(listing.tradingSymbol, listing.exchange, opts);
  }

  async getStockAnnouncements(
    instrumentId: string,
    exchange?: string,
    opts?: {
      limit?: number | undefined;
      page?: number | undefined;
      category?: AnnouncementCategory | undefined;
    },
  ) {
    const instrument = await this.getInstrument(instrumentId);
    const listing = canonicalInstrumentRepository.pickListing(instrument, exchange);
    return newsService.getStockAnnouncements(listing.tradingSymbol, listing.exchange, opts);
  }
}

export const instrumentDataService = new InstrumentDataService();