import { AppError } from '../../../utils/appError.js';
import { instrumentDataService } from './instrumentDataService.js';

export type ShareholdingResponse = {
  instrumentId: string;
  availability: 'structured_unavailable' | 'announcements_only';
  structuredPattern: null;
  relatedAnnouncements: Array<{
    id: string;
    title: string;
    publishedAt: string;
    source: string;
    category: string;
    url: string | null;
  }>;
  disclaimer: string;
  retrievedAt: string;
};

/**
 * Structured shareholding % (promoter/FII/DII) requires a licensed feed.
 * We surface exchange filings categorized as shareholding_pattern when present.
 */
export class ShareholdingService {
  async getShareholding(instrumentId: string, exchange?: string): Promise<ShareholdingResponse> {
    const announcements = await instrumentDataService.getStockAnnouncements(instrumentId, exchange, {
      category: 'shareholding_pattern',
      limit: 20,
      page: 1,
    });

    const items =
      announcements.items?.map((item) => ({
        id: item.id,
        title: item.title,
        publishedAt: item.publishedAt,
        source: announcements.freshness.provider || item.exchange,
        category: item.category,
        url: item.sourceUrl ?? null,
      })) ?? [];

    if (items.length === 0) {
      throw new AppError(
        'PROVIDER_UNAVAILABLE',
        'Structured shareholding pattern is not available; no shareholding filings found for this instrument',
        503,
        { retryable: false, details: { structuredPattern: false } },
      );
    }

    return {
      instrumentId,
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