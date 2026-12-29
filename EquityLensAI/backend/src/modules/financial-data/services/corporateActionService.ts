import type { CorporateActionItem, CorporateActionsResearchResponse } from '@equitylensai/shared';
import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';
import { newsService } from '../../../news/services/newsService.js';
import { canonicalInstrumentRepository } from '../repositories/canonicalInstrumentRepository.js';

type CorporateActionRow = {
  id: string;
  instrument_id: string;
  action_type: string;
  announcement_date: string | null;
  ex_date: string | null;
  record_date: string | null;
  effective_date: string | null;
  ratio_numerator: number | string | null;
  ratio_denominator: number | string | null;
  amount_per_share: number | string | null;
  currency: string | null;
  external_reference: string | null;
  ingested_at: string;
};

export class CorporateActionService {
  async listForInstrument(instrumentId: string): Promise<
    Array<{
      id: string;
      actionType: string;
      announcementDate: string | null;
      exDate: string | null;
      recordDate: string | null;
      effectiveDate: string | null;
      ratioNumerator: number | null;
      ratioDenominator: number | null;
      amountPerShare: number | null;
      currency: string | null;
    }>
  > {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return [];
    }

    const { data } = await postgrestRequest<CorporateActionRow[]>(
      `corporate_actions?instrument_id=eq.${encodeURIComponent(instrumentId)}&order=ex_date.desc.nullslast`,
    );

    return (data ?? []).map((row) => ({
      id: row.id,
      actionType: row.action_type,
      announcementDate: row.announcement_date,
      exDate: row.ex_date,
      recordDate: row.record_date,
      effectiveDate: row.effective_date,
      ratioNumerator: row.ratio_numerator !== null ? Number(row.ratio_numerator) : null,
      ratioDenominator: row.ratio_denominator !== null ? Number(row.ratio_denominator) : null,
      amountPerShare: row.amount_per_share !== null ? Number(row.amount_per_share) : null,
      currency: row.currency,
    }));
  }

  async listForSymbol(symbol: string, exchange?: string): Promise<CorporateActionsResearchResponse> {
    const cleanSymbol = symbol.trim().toUpperCase();
    const cleanExchange = (exchange || 'NSE').toUpperCase();
    const instrument = await canonicalInstrumentRepository.findByListingSymbol(
      cleanSymbol,
      cleanExchange,
    );

    let items: CorporateActionItem[] = [];
    if (instrument) {
      items = await this.listForInstrument(instrument.id);
    }

    if (items.length > 0) {
      return {
        instrumentId: instrument?.id ?? null,
        symbol: cleanSymbol,
        exchange: cleanExchange,
        items,
        source: 'corporate_actions',
        retrievedAt: new Date().toISOString(),
      };
    }

    let announcementItems: Awaited<ReturnType<typeof newsService.getStockAnnouncements>>['items'] = [];
    try {
      const announcements = await newsService.getStockAnnouncements(cleanSymbol, cleanExchange, {
        limit: 30,
        page: 1,
      });
      announcementItems = announcements.items ?? [];
    } catch {
      announcementItems = [];
    }
    const derived = announcementItems
      .filter((item) =>
        ['dividend', 'stock_split', 'bonus_issue', 'rights_issue'].includes(item.category),
      )
      .map((item) => ({
        id: item.id,
        actionType:
          item.category === 'bonus_issue'
            ? 'bonus'
            : item.category === 'rights_issue'
              ? 'rights'
              : item.category,
        announcementDate: item.publishedAt?.slice(0, 10) ?? null,
        exDate: null,
        recordDate: null,
        effectiveDate: null,
        ratioNumerator: null,
        ratioDenominator: null,
        amountPerShare: parseDividendAmount(item.title),
        currency: cleanExchange === 'NSE' || cleanExchange === 'BSE' ? 'INR' : null,
        title: item.title,
        sourceUrl: item.sourceUrl ?? null,
      }));

    return {
      instrumentId: instrument?.id ?? null,
      symbol: cleanSymbol,
      exchange: cleanExchange,
      items: derived,
      source: derived.length > 0 ? 'announcements' : 'unavailable',
      retrievedAt: new Date().toISOString(),
    };
  }
}

function parseDividendAmount(title: string): number | null {
  const match = title.match(/(?:rs\.?|inr|₹)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (!match?.[1]) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

export const corporateActionService = new CorporateActionService();