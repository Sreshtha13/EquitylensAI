import type { Market, MarketOverview } from '@equitylensai/shared';
import { marketService } from './marketService.js';
import { phase5PortfolioRepository } from '../portfolio/repositories/phase5PortfolioRepository.js';
import { UPCOMING_MARKET_EVENT_TYPES } from '../calendar/eventCategoryMap.js';

function localIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export class MarketIntelligenceService {
  async getEnrichedOverview(market: Market = 'nse'): Promise<MarketOverview> {
    const base = await marketService.getMarketOverview(market);

    const today = localIsoDate(new Date());
    const monthAhead = localIsoDate(new Date(Date.now() + 30 * 86_400_000));
    const allowedExchanges = market === 'us' ? new Set(['US']) : new Set(['NSE', 'BSE']);

    const upcoming = await phase5PortfolioRepository.listInvestmentEvents({
      from: today,
      to: monthAhead,
      limit: 100,
    });

    return {
      ...base,
      breadth: {
        universe: market === 'nse' ? 'NSE listed equities (provider subset)' : 'US equities (provider subset)',
        advances: null,
        declines: null,
        unchanged: null,
        advanceDeclineRatio: null,
        weekHighs52: null,
        weekLows52: null,
        status: 'unavailable',
        asOf: base.retrievedAt,
      },
      sectorPerformance: [],
      gainers: [],
      losers: [],
      volumeLeaders: [],
      institutionalActivity: {
        status: 'unavailable',
        reportingDate: null,
        fiiNetInr: null,
        diiNetInr: null,
        note: 'Official FII/DII flow series requires a licensed exchange statistics feed; not fabricated here.',
      },
      upcomingEarnings: upcoming
        .filter(
          (event) =>
            UPCOMING_MARKET_EVENT_TYPES.includes(event.eventType) &&
            allowedExchanges.has(event.exchange),
        )
        .map((e) => ({
          symbol: e.symbol,
          exchange: e.exchange,
          eventDate: e.eventDate,
          title: e.title,
        })),
    };
  }
}

export const marketIntelligenceService = new MarketIntelligenceService();