import { getEnv } from '../../../config/index.js';
import { angelProvider } from '../../../market/providers/angel/index.js';
import { yahooProvider } from '../../../market/providers/yahoo/index.js';
import { providerReconciliationService } from './provider-reconciliation.service.js';

function mapSourceToProviderCode(source: string): string {
  const lower = source.toLowerCase();
  if (lower.includes('angel')) return 'angel_one';
  if (lower.includes('yahoo')) return 'yahoo_finance';
  return source;
}

/**
 * When enabled, fetches the alternate NSE/BSE quote provider and records a reconciliation check.
 */
export async function reconcileLiveQuoteIfEnabled(input: {
  exchange: string;
  symbol: string;
  primarySource: string;
  primaryPrice: number | null;
}): Promise<'SKIPPED' | 'VERIFIED' | 'CONFLICTED'> {
  if (input.primaryPrice === null || !Number.isFinite(input.primaryPrice)) {
    return 'SKIPPED';
  }

  const env = getEnv();
  if (!env.FINANCIAL_DATA_QUOTE_RECONCILIATION_ENABLED) {
    return 'SKIPPED';
  }

  const exchange = input.exchange.toUpperCase();
  if (exchange !== 'NSE' && exchange !== 'BSE') {
    return 'SKIPPED';
  }

  const primaryCode = mapSourceToProviderCode(input.primarySource);
  const primaryIsAngel = primaryCode === 'angel_one';

  try {
    if (primaryIsAngel && !yahooProvider.isConfigured()) return 'SKIPPED';
    if (!primaryIsAngel && !angelProvider.isConfigured()) return 'SKIPPED';

    const secondary = primaryIsAngel
      ? await yahooProvider.getQuote({ symbol: input.symbol, exchange })
      : await angelProvider.getQuote({ symbol: input.symbol, exchange });

    if (secondary.price === null || !Number.isFinite(secondary.price)) {
      return 'SKIPPED';
    }

    const secondaryCode = primaryIsAngel ? 'yahoo_finance' : 'angel_one';

    return providerReconciliationService.reconcileQuotePrices({
      providerCodeA: primaryCode,
      providerCodeB: secondaryCode,
      field: 'last_price',
      valueA: input.primaryPrice,
      valueB: secondary.price,
      tolerancePct: env.FINANCIAL_DATA_RECONCILIATION_TOLERANCE_PCT,
    });
  } catch {
    return 'SKIPPED';
  }
}

export async function reconcileEodCloseIfEnabled(input: {
  exchange: string;
  symbol: string;
  historySource: string;
  lastClose: number;
}): Promise<'SKIPPED' | 'VERIFIED' | 'CONFLICTED'> {
  return reconcileLiveQuoteIfEnabled({
    exchange: input.exchange,
    symbol: input.symbol,
    primarySource: input.historySource,
    primaryPrice: input.lastClose,
  });
}