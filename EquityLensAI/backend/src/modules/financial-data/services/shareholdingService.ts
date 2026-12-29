import type { ShareholdingResearchResponse } from '@equitylensai/shared';
import { newsService } from '../../../news/services/newsService.js';
import { canonicalInstrumentRepository } from '../repositories/canonicalInstrumentRepository.js';

/**
 * Structured shareholding % (promoter/FII/DII) requires a licensed feed.
 * We surface exchange filings categorized as shareholding_pattern when present.
 * Percentages are never fabricated from filing titles or PDFs.
 */
export class ShareholdingService {
  async getShareholding(instrumentId: string, exchange?: string): Promise<ShareholdingResearchResponse> {
    const instrument = await canonicalInstrumentRepository.getById(instrumentId);
    const listing = canonicalInstrumentRepository.pickListing(instrument, exchange);
    return this.getShareholdingBySymbol(listing.tradingSymbol, listing.exchange, instrumentId);
  }

  async getShareholdingBySymbol(
    symbol: string,
    exchange?: string,
    instrumentId: string | null = null,
  ): Promise<ShareholdingResearchResponse> {
    const cleanSymbol = symbol.trim().toUpperCase();
    const cleanExchange = (exchange || 'NSE').toUpperCase();
    let items: ShareholdingResearchResponse['relatedAnnouncements'] = [];
    try {
      const announcements = await newsService.getStockAnnouncements(cleanSymbol, cleanExchange, {
        category: 'shareholding_pattern',
        limit: 20,
        page: 1,
      });
      items =
        announcements.items?.map((item) => ({
          id: item.id,
          title: item.title,
          publishedAt: item.publishedAt,
          source: item.exchange,
          category: item.category,
          url: item.sourceUrl ?? null,
        })) ?? [];
    } catch {
      items = [];
    }

    if (items.length === 0) {
      return {
        instrumentId,
        symbol: cleanSymbol,
        exchange: cleanExchange,
        availability: 'unavailable',
        structuredPattern: null,
        relatedAnnouncements: [],
        disclaimer:
          'Structured promoter/FII/DII percentages require a licensed shareholding feed. No shareholding filings were found for this instrument.',
        retrievedAt: new Date().toISOString(),
      };
    }

    return {
      instrumentId,
      symbol: cleanSymbol,
      exchange: cleanExchange,
      availability: 'announcements_only',
      structuredPattern: null,
      relatedAnnouncements: items,
      disclaimer:
        'Percentages and holder breakdowns are not parsed from filings. Use linked exchange documents for authoritative shareholding data.',
      retrievedAt: new Date().toISOString(),
    };
  }
}

export const shareholdingService = new ShareholdingService();
