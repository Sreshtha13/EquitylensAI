import { yf } from '../../market/providers/yahoo/client.js';
import { logger } from '../../utils/logger.js';
import type { SupportedCurrency } from '@equitylensai/shared';

export type FxStatus = 'VERIFIED' | 'STALE' | 'UNAVAILABLE' | 'INVALID';

export interface ExchangeRateObservation {
  fromCurrency: SupportedCurrency;
  toCurrency: SupportedCurrency;
  rate: number | null;
  source: string;
  observedAt: string | null;
  retrievedAt: string;
  status: FxStatus;
  isStale: boolean;
}

const VERIFIED_FRESHNESS_MS = 15 * 60 * 1000;
const STALE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CACHE_TTL_MS = 5 * 60 * 1000;

type CacheEntry = {
  observation: ExchangeRateObservation;
  expiresAt: number;
};

function classifyAge(observedAtMs: number, now: number): FxStatus {
  const age = now - observedAtMs;
  if (!Number.isFinite(observedAtMs) || age < 0) {
    return 'INVALID';
  }
  if (age <= VERIFIED_FRESHNESS_MS) {
    return 'VERIFIED';
  }
  if (age <= STALE_MAX_AGE_MS) {
    return 'STALE';
  }
  return 'UNAVAILABLE';
}

class CurrencyService {
  private cache = new Map<string, CacheEntry>();

  /**
   * Retrieves an exchange-rate observation between two supported currencies.
   * Missing, invalid, or expired rates are never replaced with 1.0 or a hardcoded estimate.
   */
  async getExchangeRate(
    from: SupportedCurrency,
    to: SupportedCurrency,
  ): Promise<ExchangeRateObservation> {
    const retrievedAt = new Date().toISOString();

    if (from === to) {
      return {
        fromCurrency: from,
        toCurrency: to,
        rate: 1.0,
        source: 'identity',
        observedAt: retrievedAt,
        retrievedAt,
        status: 'VERIFIED',
        isStale: false,
      };
    }

    const pairKey = `${from}_${to}`;
    const cached = this.cache.get(pairKey);
    const now = Date.now();

    if (cached && now < cached.expiresAt && cached.observation.status === 'VERIFIED') {
      return cached.observation;
    }

    let invert = false;
    if (from === 'USD' && to === 'INR') {
      invert = false;
    } else if (from === 'INR' && to === 'USD') {
      invert = true;
    } else {
      return this.unavailable(from, to, retrievedAt, 'unsupported_pair');
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const quote: any = await yf.quote('USDINR=X');
      const rawPrice = quote?.regularMarketPrice ?? quote?.price ?? null;

      if (typeof rawPrice !== 'number' || !Number.isFinite(rawPrice) || rawPrice <= 0) {
        logger.warn({ pairKey, rawPrice }, 'FX provider returned an invalid rate');
        return this.fromCacheOrUnavailable(from, to, pairKey, retrievedAt, 'invalid_provider_rate');
      }

      const observedAtMs = quote?.regularMarketTime
        ? new Date(quote.regularMarketTime).getTime()
        : now;
      const status = classifyAge(observedAtMs, now);
      if (status === 'INVALID' || status === 'UNAVAILABLE') {
        return this.fromCacheOrUnavailable(from, to, pairKey, retrievedAt, 'stale_or_invalid_provider_timestamp');
      }

      const rate = invert ? 1 / rawPrice : rawPrice;
      if (!Number.isFinite(rate) || rate <= 0) {
        return this.invalid(from, to, retrievedAt, 'yahoo_fx');
      }

      const observation: ExchangeRateObservation = {
        fromCurrency: from,
        toCurrency: to,
        rate: Number(rate.toFixed(6)),
        source: 'yahoo_fx',
        observedAt: new Date(observedAtMs).toISOString(),
        retrievedAt,
        status,
        isStale: status !== 'VERIFIED',
      };

      this.cache.set(pairKey, {
        observation,
        expiresAt: now + CACHE_TTL_MS,
      });

      return observation;
    } catch (err) {
      logger.warn({ err, pairKey }, 'Failed to fetch live FX rate from Yahoo Finance');
      return this.fromCacheOrUnavailable(from, to, pairKey, retrievedAt, 'provider_failure');
    }
  }

  /**
   * Retrieves a dated FX observation for historical valuation.
   * Missing historical candles are never replaced with 1.0 or a current spot estimate.
   */
  async getHistoricalRate(
    from: SupportedCurrency,
    to: SupportedCurrency,
    asOfDate: string,
  ): Promise<ExchangeRateObservation> {
    const retrievedAt = new Date().toISOString();
    const dateKey = asOfDate.split('T')[0] ?? asOfDate;

    if (from === to) {
      return {
        fromCurrency: from,
        toCurrency: to,
        rate: 1.0,
        source: 'identity',
        observedAt: `${dateKey}T00:00:00.000Z`,
        retrievedAt,
        status: 'VERIFIED',
        isStale: false,
      };
    }

    const pairKey = `${from}_${to}_${dateKey}`;
    const cached = this.cache.get(pairKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.observation;
    }

    let invert = false;
    if (from === 'USD' && to === 'INR') {
      invert = false;
    } else if (from === 'INR' && to === 'USD') {
      invert = true;
    } else {
      return this.unavailable(from, to, retrievedAt, 'unsupported_pair');
    }

    try {
      const periodStart = new Date(`${dateKey}T00:00:00.000Z`);
      const periodEnd = new Date(periodStart);
      periodEnd.setUTCDate(periodEnd.getUTCDate() + 1);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const chart: any = await yf.chart('USDINR=X', {
        period1: periodStart.toISOString().slice(0, 10),
        period2: periodEnd.toISOString().slice(0, 10),
        interval: '1d',
      });
      const quotes: Array<{ date?: Date | string; close?: number | null }> = chart?.quotes ?? [];
      const dated = quotes
        .map((quote) => {
          const observed = quote.date ? new Date(quote.date) : null;
          return {
            date: observed && !Number.isNaN(observed.getTime()) ? observed.toISOString().slice(0, 10) : null,
            close: quote.close ?? null,
          };
        })
        .filter((quote) => quote.date && quote.date <= dateKey && typeof quote.close === 'number');

      const match = dated.sort((a, b) => String(a.date).localeCompare(String(b.date))).at(-1);
      if (!match || typeof match.close !== 'number' || !Number.isFinite(match.close) || match.close <= 0) {
        return this.unavailable(from, to, retrievedAt, 'historical_rate_unavailable');
      }

      const rate = invert ? 1 / match.close : match.close;
      if (!Number.isFinite(rate) || rate <= 0) {
        return this.invalid(from, to, retrievedAt, 'yahoo_fx_historical');
      }

      const observation: ExchangeRateObservation = {
        fromCurrency: from,
        toCurrency: to,
        rate: Number(rate.toFixed(6)),
        source: 'yahoo_fx_historical',
        observedAt: `${match.date}T00:00:00.000Z`,
        retrievedAt,
        status: match.date === dateKey ? 'VERIFIED' : 'STALE',
        isStale: match.date !== dateKey,
      };
      this.cache.set(pairKey, {
        observation,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
      return observation;
    } catch (err) {
      logger.warn({ err, pairKey }, 'Failed to fetch historical FX rate');
      return this.unavailable(from, to, retrievedAt, 'historical_provider_failure');
    }
  }

  isAuthoritative(observation: ExchangeRateObservation): boolean {
    return observation.status === 'VERIFIED' && observation.rate !== null && observation.rate > 0;
  }

  clearCache(): void {
    this.cache.clear();
  }

  private fromCacheOrUnavailable(
    from: SupportedCurrency,
    to: SupportedCurrency,
    pairKey: string,
    retrievedAt: string,
    reason: string,
  ): ExchangeRateObservation {
    const cached = this.cache.get(pairKey);
    if (cached?.observation.rate && cached.observation.observedAt) {
      const observedAtMs = new Date(cached.observation.observedAt).getTime();
      const status = classifyAge(observedAtMs, Date.now());
      if (status === 'STALE' || status === 'VERIFIED') {
        return {
          ...cached.observation,
          retrievedAt,
          status: status === 'VERIFIED' ? 'STALE' : status,
          isStale: true,
          source: cached.observation.source,
        };
      }
    }

    logger.warn({ pairKey, reason }, 'FX rate unavailable; refusing fabricated conversion');
    return this.unavailable(from, to, retrievedAt, reason);
  }

  private unavailable(
    from: SupportedCurrency,
    to: SupportedCurrency,
    retrievedAt: string,
    source: string,
  ): ExchangeRateObservation {
    return {
      fromCurrency: from,
      toCurrency: to,
      rate: null,
      source,
      observedAt: null,
      retrievedAt,
      status: 'UNAVAILABLE',
      isStale: true,
    };
  }

  private invalid(
    from: SupportedCurrency,
    to: SupportedCurrency,
    retrievedAt: string,
    source: string,
  ): ExchangeRateObservation {
    return {
      fromCurrency: from,
      toCurrency: to,
      rate: null,
      source,
      observedAt: null,
      retrievedAt,
      status: 'INVALID',
      isStale: true,
    };
  }
}

export const currencyService = new CurrencyService();
