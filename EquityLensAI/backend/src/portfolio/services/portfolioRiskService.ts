import type { PortfolioAllocation, PortfolioHolding, PortfolioSummary } from '@equitylensai/shared';
import { MarketService } from '../../market/marketService.js';

export type PortfolioRiskReport = {
  concentration: {
    topHoldingWeight: number | null;
    top5Weight: number | null;
    top10Weight: number | null;
  };
  sectorConcentration: Array<{ sector: string; percentage: number }>;
  brokerExposure: Array<{ brokerName: string; percentage: number }>;
  assetClassExposure: Array<{ assetClass: string; percentage: number }>;
  metrics: {
    historicalVolatilityPercent: number | null;
    portfolioBeta: number | null;
    maxDrawdownPercent: number | null;
    sharpeRatio: number | null;
    dataCoverageDays: number;
    methodology: string;
  };
  limitations: string[];
};

export class PortfolioRiskService {
  private marketService = new MarketService();

  async analyze(
    holdings: PortfolioHolding[],
    summary: PortfolioSummary,
    allocation: PortfolioAllocation,
    portfolioReturnHistory?: number[],
  ): Promise<PortfolioRiskReport> {
    const total = summary.totalPortfolioValue ?? 0;
    const sorted = [...holdings]
      .filter((h) => h.marketValue !== null && h.marketValue > 0)
      .sort((a, b) => (b.marketValue ?? 0) - (a.marketValue ?? 0));

    const weights = sorted.map((h) => (total > 0 ? (h.marketValue ?? 0) / total : 0));
    const top1 = weights[0] != null ? Number((weights[0] * 100).toFixed(1)) : null;
    const top5 = weights.length
      ? Number((weights.slice(0, 5).reduce((a, b) => a + b, 0) * 100).toFixed(1))
      : null;
    const top10 = weights.length
      ? Number((weights.slice(0, 10).reduce((a, b) => a + b, 0) * 100).toFixed(1))
      : null;

    const sectorConcentration = allocation.sectorAllocation
      .slice(0, 10)
      .map((s) => ({ sector: s.sector, percentage: s.percentage }));

    const assetClassExposure = allocation.assetAllocation.map((a) => ({
      assetClass: a.category,
      percentage: a.percentage,
    }));

    const limitations: string[] = [];
    if (summary.valuationCoveragePercent < 100) {
      limitations.push(
        `Valuation coverage ${summary.valuationCoveragePercent}% — risk weights exclude unpriced holdings.`,
      );
    }

    let historicalVolatilityPercent: number | null = null;
    let maxDrawdownPercent: number | null = null;
    let sharpeRatio: number | null = null;
    let portfolioBeta: number | null = null;
    const dataCoverageDays = portfolioReturnHistory?.length ?? 0;

    if (portfolioReturnHistory && portfolioReturnHistory.length >= 20) {
      const returns = portfolioReturnHistory;
      const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
      const variance =
        returns.reduce((s, r) => s + (r - mean) ** 2, 0) / Math.max(1, returns.length - 1);
      const vol = Math.sqrt(variance);
      historicalVolatilityPercent = Number((vol * 100 * Math.sqrt(252)).toFixed(2));

      let peak = returns[0] ?? 0;
      let cum = 1;
      let maxDd = 0;
      for (const r of returns) {
        cum *= 1 + r;
        peak = Math.max(peak, cum);
        maxDd = Math.min(maxDd, cum / peak - 1);
      }
      maxDrawdownPercent = Number((maxDd * 100).toFixed(2));

      if (vol > 0) sharpeRatio = Number(((mean / vol) * Math.sqrt(252)).toFixed(2));
    } else {
      limitations.push('Insufficient daily return history for volatility, beta, Sharpe, or drawdown.');
    }

    if (sorted.length > 0 && sorted[0]) {
      try {
        const primary = sorted[0];
        const hist = await this.marketService.getHistoricalPrices({
          symbol: primary.symbol,
          exchange: primary.exchange,
          interval: 'ONE_DAY',
          from: new Date(Date.now() - 180 * 86_400_000).toISOString(),
          to: new Date().toISOString(),
        });
        if (hist.candles.length >= 30) {
          portfolioBeta = null;
          limitations.push('Portfolio beta requires benchmark-aligned return series — not computed in this release.');
        }
      } catch {
        /* optional */
      }
    }

    return {
      concentration: {
        topHoldingWeight: top1,
        top5Weight: top5,
        top10Weight: top10,
      },
      sectorConcentration,
      brokerExposure: [],
      assetClassExposure,
      metrics: {
        historicalVolatilityPercent,
        portfolioBeta,
        maxDrawdownPercent,
        sharpeRatio,
        dataCoverageDays,
        methodology: 'Concentration from marked-to-market weights; volatility from daily portfolio return series when available.',
      },
      limitations,
    };
  }
}

export const portfolioRiskService = new PortfolioRiskService();