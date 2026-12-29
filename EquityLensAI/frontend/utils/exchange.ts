import type { SupportedExchange } from '@equitylensai/shared';
import type { Market } from '@/types';

export function exchangeToMarket(exchange: SupportedExchange | string | undefined): Market | undefined {
  const ex = (exchange ?? 'NSE').toUpperCase();
  if (ex === 'NSE') return 'nse';
  if (ex === 'BSE') return 'bse';
  if (ex === 'US' || ex === 'NASDAQ' || ex === 'NYSE') return 'us';
  return undefined;
}