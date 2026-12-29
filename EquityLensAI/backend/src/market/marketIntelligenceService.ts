import type { Market, MarketOverview } from '@equitylensai/shared';
import { marketService } from './marketService.js';
import { phase5PortfolioRepository } from '../portfolio/repositories/phase5PortfolioRepository.js';

export class MarketIntelligenceService {
  async getEnrichedOverview(market: Market = 'nse'): Promise<MarketOverview> {
    const base = await marketService.getMarketOverview(market);

    const today = new Date().toISOString().split('T')[0]!;
    const monthAhead = new Date(Date.now() + 30 * 86_400_000).toISOString().split('T')[0]!;

    const upcoming = await phase5PortfolioRepository.listInvestmentEvents({
      from: today,
      to: monthAhead,
      limit: 20,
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
        .filter((e) => e.eventType === 'earnings' || e.eventType === 'quarterly_results')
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