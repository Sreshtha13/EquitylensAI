import type { BenchmarkHistoryResponse } from '@equitylensai/shared';
import { yahooProvider } from './providers/yahoo/index.js';

export async function getBenchmarkHistory(input: {
  exchange?: string | undefined;
  from: string;
  to: string;
}): Promise<BenchmarkHistoryResponse> {
  const exchange = (input.exchange || 'NSE').toUpperCase();
  const isIndia = exchange === 'NSE' || exchange === 'BSE';
  const symbol = isIndia ? '^NSEI' : '^GSPC';
  const name = isIndia ? 'NIFTY 50' : 'S&P 500';

  const history = await yahooProvider.getHistoricalPrices({
    symbol,
    exchange: isIndia ? 'NSE' : 'US',
    interval: 'ONE_DAY',
    from: input.from,
    to: input.to,
  });

  return {
    symbol,
    name,
    candles: history.candles
      .filter((c) => typeof c.close === 'number')
      .map((c) => ({ timestamp: c.timestamp, close: c.close })),
    source: history.source,
    retrievedAt: history.retrievedAt,
  };
}
