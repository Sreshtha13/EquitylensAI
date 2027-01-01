import { randomUUID } from 'node:crypto';
import type { EventReminder, EventSubscription, InvestmentEvent, InvestmentEventType } from '@equitylensai/shared';
import { phase5PortfolioRepository } from '../portfolio/repositories/phase5PortfolioRepository.js';
import { investmentEventSyncService } from './investmentEventSyncService.js';

export class CalendarService {
  async ingestSymbolEvents(symbol: string, exchange: string): Promise<InvestmentEvent[]> {
    const cleanSymbol = symbol.trim().toUpperCase();
    const cleanExchange = exchange.toUpperCase();
    await investmentEventSyncService.syncSymbol(cleanSymbol, cleanExchange);
    return phase5PortfolioRepository.listInvestmentEvents({
      symbol: cleanSymbol,
      exchange: cleanExchange,
      limit: 500,
    });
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
