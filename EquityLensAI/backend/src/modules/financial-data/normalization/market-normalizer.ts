import type { PriceCandle } from '../../../market/types.js';
import { toTradingDateUtc, toUtcIso } from './timestamp-normalizer.js';

export type NormalizedMarketObservation = {
  tradingDate: string;
  sourceTimestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
  currency: string;
};

export function normalizeDailyCandle(
  candle: PriceCandle,
  currency = 'INR',
): NormalizedMarketObservation | null {
  const open = candle.open;
  const high = candle.high;
  const low = candle.low;
  const close = candle.close;
  if (
    open === null ||
    high === null ||
    low === null ||
    close === null ||
    open <= 0 ||
    close <= 0
  ) {
    return null;
  }
  const sourceTimestamp = toUtcIso(candle.timestamp);
  return {
    tradingDate: toTradingDateUtc(candle.timestamp),
    sourceTimestamp,
    open,
    high,
    low,
    close,
    volume: candle.volume,
    currency,
  };
}