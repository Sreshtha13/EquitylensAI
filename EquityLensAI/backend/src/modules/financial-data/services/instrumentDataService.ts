import { marketService } from '../../../market/marketService.js';
import { financialService } from '../../../financial/financialService.js';
import { newsService } from '../../../news/services/newsService.js';
import type { AnnouncementCategory } from '@equitylensai/shared';
import type { CandleInterval } from '../../../market/types.js';
import { canonicalInstrumentRepository } from '../repositories/canonicalInstrumentRepository.js';
import type { CanonicalInstrument } from '../types.js';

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
    },
  ) {
    const instrument = await this.getInstrument(instrumentId);
    const listing = canonicalInstrumentRepository.pickListing(instrument, opts.exchange);
    return marketService.getHistoricalPrices({
      symbol: listing.tradingSymbol,
      exchange: listing.exchange,
      interval: opts.interval,
      from: opts.from,
      to: opts.to,
    });
  }

  async getQuote(instrumentId: string, exchange?: string) {
    const instrument = await this.getInstrument(instrumentId);
    const listing = canonicalInstrumentRepository.pickListing(instrument, exchange);
    return marketService.getQuote({
      symbol: listing.tradingSymbol,
      exchange: listing.exchange,
    });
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