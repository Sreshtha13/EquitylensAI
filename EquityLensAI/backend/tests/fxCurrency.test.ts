import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCache } from '../src/config/index.js';
import { currencyService } from '../src/portfolio/services/currencyService.js';
import { yf } from '../src/market/providers/yahoo/client.js';
import { portfolioAccountingService } from '../src/portfolio/services/portfolioAccountingService.js';

describe('FX conversion integrity', () => {
  beforeEach(() => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
    });
    currencyService.clearCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    currencyService.clearCache();
    resetEnvCache();
  });

  it('returns identity conversion for the same currency', async () => {
    const obs = await currencyService.getExchangeRate('INR', 'INR');
    expect(obs.status).toBe('VERIFIED');
    expect(obs.rate).toBe(1);
    expect(obs.source).toBe('identity');
  });

  it('returns a verified rate from the provider', async () => {
    vi.spyOn(yf, 'quote').mockResolvedValue({
      regularMarketPrice: 83.25,
      regularMarketTime: new Date(),
    } as never);

    const obs = await currencyService.getExchangeRate('USD', 'INR');
    expect(obs.status).toBe('VERIFIED');
    expect(obs.rate).toBe(83.25);
    expect(obs.source).toBe('yahoo_fx');
    expect(obs.observedAt).toBeTruthy();
  });

  it('does not fabricate a rate when the provider fails', async () => {
    vi.spyOn(yf, 'quote').mockRejectedValue(new Error('provider down'));
    const obs = await currencyService.getExchangeRate('USD', 'INR');
    expect(obs.status).toBe('UNAVAILABLE');
    expect(obs.rate).toBeNull();
    expect(obs.source).not.toBe('fallback_estimate');
  });

  it('rejects an invalid provider rate', async () => {
    vi.spyOn(yf, 'quote').mockResolvedValue({
      regularMarketPrice: -1,
      regularMarketTime: new Date(),
    } as never);

    const obs = await currencyService.getExchangeRate('USD', 'INR');
    expect(['INVALID', 'UNAVAILABLE']).toContain(obs.status);
    expect(obs.rate).toBeNull();
  });

  it('identifies a stale cached rate instead of presenting it as current', async () => {
    vi.spyOn(yf, 'quote').mockResolvedValue({
      regularMarketPrice: 83.1,
      regularMarketTime: new Date(Date.now() - 20 * 60 * 1000),
    } as never);

    const obs = await currencyService.getExchangeRate('USD', 'INR');
    expect(obs.status).toBe('STALE');
    expect(obs.isStale).toBe(true);
    expect(obs.rate).toBe(83.1);
  });

  it('does not fabricate a historical rate when the provider fails', async () => {
    vi.spyOn(yf, 'chart').mockRejectedValue(new Error('historical fx down'));
    const obs = await currencyService.getHistoricalRate('USD', 'INR', '2026-10-01');
    expect(obs.status).toBe('UNAVAILABLE');
    expect(obs.rate).toBeNull();
  });

  it('uses a dated historical candle when one is available', async () => {
    vi.spyOn(yf, 'chart').mockResolvedValue({
      quotes: [{ date: new Date('2026-10-01T00:00:00.000Z'), close: 83.4 }],
    } as never);
    const obs = await currencyService.getHistoricalRate('USD', 'INR', '2026-10-01');
    expect(obs.status).toBe('VERIFIED');
    expect(obs.rate).toBe(83.4);
    expect(obs.source).toBe('yahoo_fx_historical');
  });

  it('does not convert holdings with a missing FX rate using 1.0', () => {
    const positions = new Map([
      [
        'AAPL:US',
        {
          symbol: 'AAPL',
          exchange: 'US' as const,
          quantity: 2,
          averageBuyPrice: 100,
          totalCostBasis: 200,
          realizedPnL: 0,
          dividendIncome: 0,
          currency: 'USD',
        },
      ],
    ]);
    const quotesMap = new Map([
      [
        'AAPL:US',
        {
          price: 110,
          freshness: 'delayed' as const,
          source: 'yahoo',
          observedAt: new Date().toISOString(),
          isStale: false,
        },
      ],
    ]);

    const result = portfolioAccountingService.buildHoldings(
      positions,
      quotesMap,
      new Map(),
      'INR',
    );

    expect(result.holdings[0]?.marketValue).toBeNull();
    expect(result.holdings[0]?.fxStatus).toBe('UNAVAILABLE');
    expect(result.holdings[0]?.originalCurrency).toBe('USD');
    expect(result.holdings[0]?.originalMarketValue).toBe(220);
    expect(result.fxUnavailableCount).toBe(1);
  });

  it('returns a cached verified rate without calling the provider again', async () => {
    const quote = vi.spyOn(yf, 'quote').mockResolvedValue({
      regularMarketPrice: 83.4,
      regularMarketTime: new Date(),
    } as never);

    const first = await currencyService.getExchangeRate('USD', 'INR');
    const second = await currencyService.getExchangeRate('USD', 'INR');
    expect(first.status).toBe('VERIFIED');
    expect(second.rate).toBe(first.rate);
    expect(quote).toHaveBeenCalledTimes(1);
  });

  it('marks an unsupported currency pair as unavailable', async () => {
    const obs = await currencyService.getExchangeRate('EUR' as never, 'INR');
    expect(obs.status).toBe('UNAVAILABLE');
    expect(obs.rate).toBeNull();
  });

  it('falls back to a stale cached observation when the provider later fails', async () => {
    vi.spyOn(yf, 'quote')
      .mockResolvedValueOnce({
        regularMarketPrice: 83.2,
        regularMarketTime: new Date(Date.now() - 20 * 60 * 1000),
      } as never)
      .mockRejectedValueOnce(new Error('provider down'));

    const stale = await currencyService.getExchangeRate('USD', 'INR');
    expect(stale.status).toBe('STALE');

    const afterFailure = await currencyService.getExchangeRate('USD', 'INR');
    expect(afterFailure.rate).toBe(83.2);
    expect(afterFailure.status).toBe('STALE');
    expect(afterFailure.isStale).toBe(true);
  });

  it('does not convert mixed-currency holdings when FX is missing', () => {
    const positions = new Map([
      [
        'AAPL:US',
        {
          symbol: 'AAPL',
          exchange: 'US' as const,
          quantity: 1,
          averageBuyPrice: 100,
          totalCostBasis: 100,
          realizedPnL: 0,
          dividendIncome: 0,
          currency: 'USD',
        },
      ],
      [
        'RELIANCE:NSE',
        {
          symbol: 'RELIANCE',
          exchange: 'NSE' as const,
          quantity: 1,
          averageBuyPrice: 2500,
          totalCostBasis: 2500,
          realizedPnL: 0,
          dividendIncome: 0,
          currency: 'INR',
        },
      ],
    ]);
    const quotesMap = new Map([
      [
        'AAPL:US',
        {
          price: 110,
          freshness: 'delayed' as const,
          source: 'yahoo',
          observedAt: new Date().toISOString(),
          isStale: false,
        },
      ],
      [
        'RELIANCE:NSE',
        {
          price: 2600,
          freshness: 'delayed' as const,
          source: 'yahoo',
          observedAt: new Date().toISOString(),
          isStale: false,
        },
      ],
    ]);

    const result = portfolioAccountingService.buildHoldings(positions, quotesMap, new Map(), 'INR');
    const usd = result.holdings.find((item) => item.symbol === 'AAPL');
    const inr = result.holdings.find((item) => item.symbol === 'RELIANCE');
    expect(usd?.marketValue).toBeNull();
    expect(usd?.unpriced).toBe(true);
    expect(inr?.marketValue).toBe(2600);
    expect(result.unpricedCount).toBe(1);
    expect(result.totalHoldingsMarketValue).toBe(2600);
  });

  it('leaves every holding unpriced when quotes are missing', () => {
    const positions = new Map([
      [
        'TCS:NSE',
        {
          symbol: 'TCS',
          exchange: 'NSE' as const,
          quantity: 2,
          averageBuyPrice: 3000,
          totalCostBasis: 6000,
          realizedPnL: 0,
          dividendIncome: 0,
          currency: 'INR',
        },
      ],
    ]);
    const result = portfolioAccountingService.buildHoldings(positions, new Map(), new Map(), 'INR');
    expect(result.holdings[0]?.marketValue).toBeNull();
    expect(result.holdings[0]?.unpriced).toBe(true);
    expect(result.unpricedCount).toBe(1);
    expect(result.totalHoldingsMarketValue).toBe(0);
  });
});
