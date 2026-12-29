/**
 * FinancialService — orchestrates financial data retrieval, normalisation,
 * deterministic calculation, and health scoring.
 *
 * Provider chain: Yahoo Finance (primary, no key required) → error propagated.
 * Results are cached in memory with a 4-hour TTL and 24-hour stale window
 * because financial statements change quarterly, not minute-to-minute.
 */

import type { FinancialAnalysis, FinancialStatements } from '@equitylensai/shared';
import { yahooFinancialProvider } from './providers/yahooFinancialProvider.js';
import {
  calcCashFlow,
  calcGrowth,
  calcLeverage,
  calcLiquidity,
  calcProfitability,
  calcValuation,
} from './calculators/ratioCalculators.js';
import { calcHealthScore } from './healthScore/healthScoreEngine.js';
import type { FinancialDataRequest, RawFinancialData } from './types.js';
import { MemoryCache } from '../market/cache/memoryCache.js';
import { CacheManager } from '../market/cache/cacheManager.js';
import { AppError } from '../utils/appError.js';
import { logger } from '../utils/logger.js';
import { marketService } from '../market/marketService.js';
import { normalizeRawFinancialData } from '../modules/financial-data/normalization/financial-normalizer.js';

/** Cache with 4-hour fresh TTL, 24-hour stale window */
const financialCache = new MemoryCache({
  defaultTtlSeconds: 4 * 3600,
  defaultStaleTtlSeconds: 24 * 3600,
});

class FinancialService {
  private readonly inFlightAnalysis = new Map<string, Promise<FinancialAnalysis>>();

  /**
   * Retrieve and calculate full financial analysis for a symbol.
   * livePrice is fetched from the market service if not provided.
   */
  async getFinancialAnalysis(
    request: FinancialDataRequest,
    livePrice?: number | null,
  ): Promise<FinancialAnalysis> {
    const cacheKey = CacheManager.financialKey(
      request.exchange ?? 'default',
      request.symbol,
      undefined,
      request.period ?? 'default',
    );

    const cached = financialCache.get<FinancialAnalysis>(cacheKey);
    if (cached && !cached.isStale) {
      logger.debug({ symbol: request.symbol }, 'Financial analysis served from cache (fresh)');
      return cached.value;
    }

    const inFlight = this.inFlightAnalysis.get(cacheKey);
    if (inFlight) {
      return inFlight;
    }

    const fetchPromise = (async () => {
      let raw: RawFinancialData;
      try {
        raw = normalizeRawFinancialData(await yahooFinancialProvider.getFinancialData(request));
      } catch (err) {
        // If stale cache exists, serve it with flag
        if (cached) {
          logger.warn({ symbol: request.symbol }, 'Serving stale financial data; provider failed');
          return { ...cached.value, isStale: true };
        }
        throw err;
      }

    // ── Resolve live price, listing currency, and profile shares ─────────────
    let price: number | null = livePrice ?? null;
    let listingCurrency: string | null = null;
    let profileShares: number | null = null;
    const [quoteResult, profileResult] = await Promise.allSettled([
      marketService.getQuote({
        symbol: request.symbol,
        exchange: request.exchange,
      }),
      marketService.getCompanyProfile({
        symbol: request.symbol,
        exchange: request.exchange,
      }),
    ]);
    if (quoteResult.status === 'fulfilled') {
      listingCurrency = quoteResult.value.currency ?? null;
      if (price === null) {
        price = quoteResult.value.price;
      }
    } else {
      logger.debug(
        { symbol: request.symbol },
        'Could not fetch live price for valuation; will use null',
      );
    }
    if (profileResult.status === 'fulfilled') {
      profileShares = profileResult.value.sharesOutstanding;
    }

    // ── Assemble statements ─────────────────────────────────────────────────
    const annualHistory = this.alignPeriods(raw, 'annual');
    const quarterlyHistory = this.alignPeriods(raw, 'quarterly');
    if (annualHistory.length === 0) {
      throw new AppError(
        'FINANCIAL_DATA_UNAVAILABLE',
        `No aligned financial periods available for ${request.symbol}`,
        502,
      );
    }

    const latestAnnual = annualHistory[0]!;

    // TTM assembly
    const ttm: FinancialStatements | null =
      raw.ttmIncome && raw.ttmCashFlow && raw.ttmBalanceSheet
        ? {
            symbol: request.symbol,
            periodType: 'ttm',
            periodEndDate: raw.ttmIncome.periodEndDate,
            income: raw.ttmIncome,
            balanceSheet: raw.ttmBalanceSheet,
            cashFlow: raw.ttmCashFlow,
            source: raw.source,
            retrievedAt: raw.retrievedAt,
            isStale: false,
          }
        : null;

    const selected = this.selectAnalysisBase(request.period, ttm, latestAnnual, quarterlyHistory);
    const baseStatements = selected.statements;
    const baseIncome = baseStatements.income;
    const baseBalance = baseStatements.balanceSheet;
    const baseCashFlow = baseStatements.cashFlow;

    // ── Calculate metrics ───────────────────────────────────────────────────
    const profitability = calcProfitability(baseIncome, baseBalance);
    const liquidity = calcLiquidity(baseBalance, baseCashFlow);
    const leverage = calcLeverage(baseBalance, baseIncome);

    // Shares outstanding from base income, latest annual statement, or company profile
    const shares =
      baseIncome.dilutedSharesOutstanding ??
      baseIncome.basicSharesOutstanding ??
      latestAnnual.income.dilutedSharesOutstanding ??
      latestAnnual.income.basicSharesOutstanding ??
      profileShares;
    const currenciesAlign =
      listingCurrency === null || listingCurrency.toUpperCase() === raw.currency.toUpperCase();
    const marketCapValue = price !== null && shares !== null ? price * shares : null;

    const cashFlow = calcCashFlow(
      baseCashFlow,
      baseIncome,
      currenciesAlign ? marketCapValue : null,
      baseIncome.periodEndDate,
    );
    const growth =
      selected.period === 'quarterly'
        ? calcGrowth(baseStatements, quarterlyHistory[4] ?? quarterlyHistory[1], quarterlyHistory)
        : calcGrowth(latestAnnual, annualHistory[1], annualHistory);
    const valuation = currenciesAlign
      ? calcValuation(baseIncome, baseBalance, baseCashFlow, price, shares)
      : {
          ...calcValuation(baseIncome, baseBalance, baseCashFlow, null, shares),
          marketCap: {
            value: marketCapValue,
            formula: 'Price × SharesOutstanding',
            unit: 'currency' as const,
            periodEndDate: baseIncome.periodEndDate,
            isBlended: undefined,
          },
        };

    const healthScore = calcHealthScore(
      request.symbol,
      profitability,
      liquidity,
      leverage,
      cashFlow,
      growth,
      baseIncome.periodEndDate,
    );

    const isStale = this.isRetrievedAtStale(raw.retrievedAt);
    const analysis: FinancialAnalysis = {
      symbol: request.symbol,
      name: raw.name,
      currency: raw.currency,
      latestAnnual,
      ttm,
      annualHistory,
      quarterlyHistory,
      profitability,
      liquidity,
      leverage,
      cashFlow,
      growth,
      valuation,
      healthScore,
      source: raw.source,
      retrievedAt: raw.retrievedAt,
      isStale,
      analysisPeriod: selected.period,
      statementScope: 'unverified',
      scopeNote: [
        request.scope
          ? `Requested ${request.scope} scope cannot be verified from the current financial provider.`
          : 'The current financial provider does not identify consolidated versus standalone statements.',
        listingCurrency && listingCurrency.toUpperCase() !== raw.currency.toUpperCase()
          ? `Statement currency is ${raw.currency} while the listing trades in ${listingCurrency}. Price-based valuation multiples are omitted rather than mixed across currencies.`
          : null,
      ]
        .filter((note): note is string => Boolean(note))
        .join(' '),
    };

    financialCache.set(cacheKey, analysis);
    return analysis;
  })();

      this.inFlightAnalysis.set(cacheKey, fetchPromise);
      try {
        return await fetchPromise;
      } finally {
        this.inFlightAnalysis.delete(cacheKey);
      }
    }

  /**
   * Returns just the raw financial statements (no ratio calculation).
   * Useful for the statements-only endpoint.
   */
  async getStatements(request: FinancialDataRequest) {
    const cacheKey = `stmts:${(request.exchange ?? 'default').toUpperCase()}:${request.symbol.toUpperCase()}`;

    const cached = financialCache.get<RawFinancialData>(cacheKey);
    const raw =
      cached && !cached.isStale
        ? cached.value
        : normalizeRawFinancialData(await yahooFinancialProvider.getFinancialData(request));
    if (!cached || cached.isStale) {
      financialCache.set(cacheKey, raw);
    }

    const period = request.period ?? 'annual';
    const aligned =
      period === 'quarterly'
        ? this.alignPeriods(raw, 'quarterly')
        : period === 'ttm'
          ? this.alignPeriods(raw, 'annual').slice(0, 1)
          : this.alignPeriods(raw, 'annual');

    return {
      ...raw,
      period,
      statements: aligned,
    };
  }

  /** Align income, balance sheet, and cash flow periods by periodEndDate */
  private alignPeriods(
    raw: RawFinancialData,
    periodType: 'annual' | 'quarterly',
  ): FinancialStatements[] {
    const result: FinancialStatements[] = [];
    const incomeStatements =
      periodType === 'annual' ? raw.incomeStatements : raw.quarterlyIncomeStatements;
    const balanceSheets = periodType === 'annual' ? raw.balanceSheets : raw.quarterlyBalanceSheets;
    const cashFlowStatements =
      periodType === 'annual' ? raw.cashFlowStatements : raw.quarterlyCashFlowStatements;

    for (const income of incomeStatements) {
      const period = income.periodEndDate;
      const bs = balanceSheets.find((b) => b.periodEndDate === period);
      const cf = cashFlowStatements.find((c) => c.periodEndDate === period);

      // We need at least the balance sheet; cash flow is highly desirable
      if (!bs) continue;

      result.push({
        symbol: income.symbol,
        periodType: income.periodType,
        periodEndDate: period,
        income,
        balanceSheet: bs,
        cashFlow:
          cf ??
          this.emptyCashFlow(
            income.symbol,
            income.currency,
            period,
            raw.source,
            raw.retrievedAt,
            periodType,
          ),
        source: raw.source,
        retrievedAt: raw.retrievedAt,
        isStale: this.isRetrievedAtStale(raw.retrievedAt),
      });
    }

    return result;
  }

  private selectAnalysisBase(
    requested: FinancialDataRequest['period'],
    ttm: FinancialStatements | null,
    latestAnnual: FinancialStatements,
    quarterlyHistory: FinancialStatements[],
  ): { statements: FinancialStatements; period: 'annual' | 'quarterly' | 'ttm' } {
    if (requested === 'annual') {
      return { statements: latestAnnual, period: 'annual' };
    }
    if (requested === 'ttm') {
      return ttm ? { statements: ttm, period: 'ttm' } : { statements: latestAnnual, period: 'annual' };
    }
    if (requested === 'quarterly') {
      const latestQuarter = quarterlyHistory[0];
      return latestQuarter
        ? { statements: latestQuarter, period: 'quarterly' }
        : { statements: latestAnnual, period: 'annual' };
    }
    return ttm ? { statements: ttm, period: 'ttm' } : { statements: latestAnnual, period: 'annual' };
  }

  private isRetrievedAtStale(retrievedAt: string): boolean {
    const ts = Date.parse(retrievedAt);
    if (!Number.isFinite(ts)) return true;
    return Date.now() - ts > 24 * 3600 * 1000;
  }

  private emptyCashFlow(
    symbol: string,
    currency: string,
    periodEndDate: string,
    source: string,
    retrievedAt: string,
    periodType: 'annual' | 'quarterly',
  ) {
    return {
      symbol,
      periodType,
      periodEndDate,
      currency,
      netIncome: null,
      deprecationAndAmortization: null,
      changesInWorkingCapital: null,
      operatingCashFlow: null,
      capitalExpenditures: null,
      investingCashFlow: null,
      dividendsPaid: null,
      financingCashFlow: null,
      freeCashFlow: null,
      source,
      retrievedAt,
    };
  }

  getCacheStats() {
    return financialCache.getStats();
  }
}

export const financialService = new FinancialService();
