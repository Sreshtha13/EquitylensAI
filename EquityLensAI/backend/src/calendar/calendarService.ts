import { randomUUID } from 'node:crypto';
import type { EventReminder, EventSubscription, InvestmentEvent, InvestmentEventType } from '@equitylensai/shared';
import { phase5PortfolioRepository } from '../portfolio/repositories/phase5PortfolioRepository.js';
import { corporateActionService } from '../modules/financial-data/services/corporateActionService.js';
import { newsService } from '../news/services/newsService.js';

function mapAnnouncementCategory(category: string): InvestmentEventType {
  switch (category) {
    case 'dividend':
      return 'dividend';
    case 'stock_split':
      return 'stock_split';
    case 'bonus_issue':
      return 'bonus_issue';
    case 'rights_issue':
      return 'rights_issue';
    case 'board_meeting':
      return 'quarterly_results';
    default:
      return 'other';
  }
}

export class CalendarService {
  async ingestSymbolEvents(symbol: string, exchange: string): Promise<InvestmentEvent[]> {
    const cleanSymbol = symbol.trim().toUpperCase();
    const cleanExchange = exchange.toUpperCase();
    const ingested: InvestmentEvent[] = [];

    const ca = await corporateActionService.listForSymbol(cleanSymbol, cleanExchange);
    for (const item of ca.items) {
      const eventDate = item.exDate || item.announcementDate || item.effectiveDate;
      if (!eventDate) continue;
      const evt: InvestmentEvent = {
        id: randomUUID(),
        instrumentId: ca.instrumentId,
        symbol: cleanSymbol,
        exchange: cleanExchange,
        eventType: mapAnnouncementCategory(item.actionType),
        title: item.title || `${item.actionType} — ${cleanSymbol}`,
        description: item.title ?? null,
        eventDate,
        eventDateConfirmed: Boolean(item.exDate),
        eventStatus: item.exDate ? 'scheduled' : 'estimated',
        sourceProvider: ca.source,
        sourceReference: item.id,
        verificationStatus: ca.source === 'corporate_actions' ? 'verified' : 'provider',
        timezone: 'Asia/Kolkata',
        ingestedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await phase5PortfolioRepository.upsertInvestmentEvent(evt);
      ingested.push(evt);
    }

    try {
      const announcements = await newsService.getStockAnnouncements(cleanSymbol, cleanExchange, {
        limit: 25,
        page: 1,
      });
      for (const ann of announcements.items ?? []) {
        const date = ann.publishedAt?.slice(0, 10);
        if (!date) continue;
        const ref = `ann-${ann.id}`;
        const evt: InvestmentEvent = {
          id: randomUUID(),
          instrumentId: ca.instrumentId,
          symbol: cleanSymbol,
          exchange: cleanExchange,
          eventType: mapAnnouncementCategory(ann.category),
          title: ann.title,
          description: ann.description ?? null,
          eventDate: date,
          eventDateConfirmed: true,
          eventStatus: 'scheduled',
          sourceProvider: 'announcements',
          sourceReference: ref,
          verificationStatus: 'unverified',
          timezone: 'Asia/Kolkata',
          ingestedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await phase5PortfolioRepository.upsertInvestmentEvent(evt);
        ingested.push(evt);
      }
    } catch {
      /* optional feed */
    }

    return ingested;
  }

  async listEvents(filters: {
    from?: string;
    to?: string;
    symbol?: string;
    exchange?: string;
    eventType?: string;
    watchlistSymbols?: string[];
    limit?: number;
  }): Promise<InvestmentEvent[]> {
    let events = await phase5PortfolioRepository.listInvestmentEvents(filters);
    if (filters.watchlistSymbols?.length) {
      const set = new Set(filters.watchlistSymbols.map((s) => s.toUpperCase()));
      events = events.filter((e) => set.has(e.symbol));
    }
    return events;
  }

  async upsertSubscription(
    userId: string,
    data: { symbol: string; exchange: string; eventTypes: InvestmentEventType[]; enabled?: boolean },
  ): Promise<EventSubscription> {
    const sub: EventSubscription = {
      id: randomUUID(),
      userId,
      symbol: data.symbol.toUpperCase(),
      exchange: data.exchange.toUpperCase(),
      eventTypes: data.eventTypes,
      enabled: data.enabled !== false,
      createdAt: new Date().toISOString(),
    };
    return phase5PortfolioRepository.upsertSubscription(sub);
  }

  async listSubscriptions(userId: string): Promise<EventSubscription[]> {
    return phase5PortfolioRepository.listSubscriptions(userId);
  }

  async createReminder(userId: string, eventId: string, remindAt: string): Promise<EventReminder> {
    const reminder: EventReminder = {
      id: randomUUID(),
      userId,
      eventId,
      remindAt,
      delivered: false,
      createdAt: new Date().toISOString(),
    };
    return phase5PortfolioRepository.createReminder(reminder);
  }

  async listReminders(userId: string): Promise<EventReminder[]> {
    return phase5PortfolioRepository.listReminders(userId);
  }
}

export const calendarService = new CalendarService();