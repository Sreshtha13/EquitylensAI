import type { ValuationHistoryPoint, ValuationHistoryResponse } from '@equitylensai/shared';
import { financialService } from './financialService.js';
import { calcValuation } from './calculators/ratioCalculators.js';
import { marketService } from '../market/marketService.js';
import { AppError } from '../utils/appError.js';
import { logger } from '../utils/logger.js';

function closestCloseOnOrBefore(
  candles: Array<{ timestamp: string; close: number }>,
  periodEndDate: string,
): number | null {
  const target = periodEndDate.slice(0, 10);
  let chosen: number | null = null;
  for (const candle of candles) {
    const day = candle.timestamp.slice(0, 10);
    if (day <= target) {
      chosen = candle.close;
    } else {
      break;
    }
  }
  return chosen;
}

export class ValuationHistoryService {
  async getHistory(
    symbol: string,
    exchange?: string,
    years = 5,
  ): Promise<ValuationHistoryResponse> {
    const cleanSymbol = symbol.trim().toUpperCase().replace(/\.(NS|BO)$/i, '');
    const cleanExchange = (exchange || 'NSE').toUpperCase();

    const analysis = await financialService.getFinancialAnalysis({
      symbol: cleanSymbol,
      exchange: cleanExchange,
      annualPeriods: Math.min(Math.max(years, 2), 8),
      period: 'annual',
    });

    let listingCurrency: string | null = null;
    let profileShares: number | null = null;
    const [quoteResult, profileResult] = await Promise.allSettled([
      marketService.getQuote({
        symbol: cleanSymbol,
        exchange: cleanExchange,
      }),
      marketService.getCompanyProfile({
        symbol: cleanSymbol,
        exchange: cleanExchange,
      }),
    ]);
    if (quoteResult.status === 'fulfilled') {
      listingCurrency = quoteResult.value.currency ?? null;
    }
    if (profileResult.status === 'fulfilled') {
      profileShares = profileResult.value.sharesOutstanding;
    }
    const currenciesAlign =
      listingCurrency === null || listingCurrency.toUpperCase() === analysis.currency.toUpperCase();

    const from = new Date();
    from.setFullYear(from.getFullYear() - years - 1);
    let candles: Array<{ timestamp: string; close: number }> = [];
    try {
      const history = await marketService.getHistoricalPrices({
        symbol: cleanSymbol,
        exchange: cleanExchange,
        interval: 'ONE_DAY',
        from: from.toISOString(),
        to: new Date().toISOString(),
      });
      candles = [...history.candles]
        .filter((c) => typeof c.close === 'number')
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
        .map((c) => ({ timestamp: c.timestamp, close: c.close }));
    } catch (err) {
      logger.warn({ err, symbol: cleanSymbol }, 'Valuation history price series unavailable');
    }

    const points: ValuationHistoryPoint[] = [...analysis.annualHistory]
      .sort((a, b) => a.periodEndDate.localeCompare(b.periodEndDate))
      .map((stmt) => {
        const price = closestCloseOnOrBefore(candles, stmt.periodEndDate);
        const shares =
          stmt.income.dilutedSharesOutstanding ??
          stmt.income.basicSharesOutstanding ??
          profileShares;
        const valuation = currenciesAlign
          ? calcValuation(stmt.income, stmt.balanceSheet, stmt.cashFlow, price, shares)
          : null;
        const pe = valuation?.peRatio.value ?? null;
        return {
          periodEndDate: stmt.periodEndDate,
          price,
          peRatio: pe,
          priceToBook: valuation?.priceToBook.value ?? null,
          evToEbitda: valuation?.evToEbitda.value ?? null,
          peNotMeaningful: pe !== null && pe < 0,
        };
      });

    if (points.length === 0) {
      throw new AppError(
        'FINANCIAL_DATA_UNAVAILABLE',
        `No annual statements available to compute valuation history for ${cleanSymbol}`,
        502,
      );
    }

    return {
      symbol: cleanSymbol,
      exchange: cleanExchange,
      currency: analysis.currency,
      source: analysis.source,
      retrievedAt: analysis.retrievedAt,
      isStale: analysis.isStale,
      points,
    };
  }
}

export const valuationHistoryService = new ValuationHistoryService();
