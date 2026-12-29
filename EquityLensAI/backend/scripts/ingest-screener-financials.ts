import { financialService } from '../src/financial/financialService.js';
import { marketService } from '../src/market/marketService.js';
import { initializeInstruments } from '../src/market/instruments/ingestion.js';
import { instrumentRepository } from '../src/market/instruments/repository.js';
import type { InstrumentRecord } from '../src/market/types.js';
import { buildScreenerRows } from '../src/ai/screener/screenerData.js';
import {
  updateScreenerCoverage,
  upsertScreenerMetrics,
  type ScreenerMetricRow,
} from '../src/ai/screener/screenerRepository.js';
import { logger } from '../src/utils/logger.js';

const BATCH_SIZE = 20;
const CONCURRENCY = 2;

function getOption(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((argument) => argument.startsWith(prefix))?.slice(prefix.length);
}

async function mapConcurrent<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  async function runWorker() {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      results[index] = await worker(items[index]!);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => runWorker()));
  return results;
}

function selectInstruments(
  instruments: InstrumentRecord[],
  exchange: string | undefined,
  limit: number | undefined,
): InstrumentRecord[] {
  const selected = instruments.filter(
    (instrument) =>
      instrument.assetType === 'equity' &&
      (instrument.exchange === 'NSE' || instrument.exchange === 'BSE') &&
      (!exchange || instrument.exchange === exchange),
  );
  return limit ? selected.slice(0, limit) : selected;
}

async function loadScreenerExtras(
  symbol: string,
  exchange: string,
  fallbackMarketCap: number | null,
): Promise<{
  sector: string | null;
  industry: string | null;
  marketCap: number | null;
  return1y: number | null;
  return3y: number | null;
}> {
  let sector: string | null = null;
  let industry: string | null = null;
  let marketCap = fallbackMarketCap;
  try {
    const profile = await marketService.getCompanyProfile({ symbol, exchange });
    sector = profile.sector;
    industry = profile.industry;
    if (marketCap === null && profile.sharesOutstanding) {
      try {
        const quote = await marketService.getQuote({ symbol, exchange });
        if (quote.price !== null) marketCap = quote.price * profile.sharesOutstanding;
      } catch {
        // Keep market cap unavailable rather than estimating.
      }
    }
  } catch {
    // Classification stays unavailable when the profile provider fails.
  }

  const return1y = await cumulativeReturn(symbol, exchange, 365);
  const return3y = await cumulativeReturn(symbol, exchange, 365 * 3);
  return { sector, industry, marketCap, return1y, return3y };
}

async function cumulativeReturn(
  symbol: string,
  exchange: string,
  days: number,
): Promise<number | null> {
  try {
    const to = new Date();
    const from = new Date(to.getTime() - days * 86400000);
    const history = await marketService.getHistoricalPrices({
      symbol,
      exchange,
      interval: 'ONE_DAY',
      from: from.toISOString(),
      to: to.toISOString(),
    });
    const candles = history.candles.filter((c) => typeof c.close === 'number' && c.close > 0);
    if (candles.length < 2) return null;
    const first = candles[0]!.close;
    const last = candles[candles.length - 1]!.close;
    return ((last - first) / first) * 100;
  } catch {
    return null;
  }
}

async function main() {
  const requestedExchange = getOption('exchange')?.toUpperCase();
  if (requestedExchange && requestedExchange !== 'NSE' && requestedExchange !== 'BSE') {
    throw new Error('Use --exchange=NSE or --exchange=BSE.');
  }
  const requestedLimit = getOption('limit');
  const limit = requestedLimit === undefined ? undefined : Number(requestedLimit);
  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) {
    throw new Error('--limit must be a positive integer.');
  }

  const hasCachedUniverse = await initializeInstruments();
  if (!hasCachedUniverse) {
    throw new Error('Run the instrument-master ingestion before screening financials.');
  }
  const exchanges = requestedExchange ? [requestedExchange] : ['NSE', 'BSE'];
  let failureCount = 0;
  let processedCount = 0;
  const exchangesWithoutUniverse: string[] = [];
  const failedSymbols: string[] = [];

  for (const exchange of exchanges) {
    const universe = instrumentRepository.list({
      exchange,
      assetType: 'equity',
    });
    const instruments = selectInstruments(universe, exchange, limit);
    let exchangeFailureCount = 0;
    await updateScreenerCoverage({
      exchange: exchange as 'NSE' | 'BSE',
      expectedInstruments: universe.length,
      refreshCompleted: false,
    });
    if (universe.length === 0) {
      exchangesWithoutUniverse.push(exchange);
      logger.error({ exchange }, 'financial_screener_instrument_universe_missing');
      continue;
    }
    logger.info(
      { exchange, selectedCount: instruments.length, expectedCount: universe.length },
      'Starting financial screener ingestion',
    );

    for (let start = 0; start < instruments.length; start += BATCH_SIZE) {
      const batch = instruments.slice(start, start + BATCH_SIZE);
      const processed = await mapConcurrent(batch, CONCURRENCY, async (instrument) => {
        try {
          const analysis = await financialService.getFinancialAnalysis({
            symbol: instrument.symbol,
            exchange,
            annualPeriods: 4,
          });
          const extras = await loadScreenerExtras(instrument.symbol, exchange, analysis.valuation.marketCap.value);
          return {
            symbol: instrument.symbol,
            rows: buildScreenerRows(analysis, {
              symbol: instrument.symbol,
              name: instrument.name,
              exchange: exchange as 'NSE' | 'BSE',
              currency: instrument.currency,
              ...extras,
            }),
          };
        } catch (error) {
          failureCount += 1;
          exchangeFailureCount += 1;
          failedSymbols.push(`${exchange}:${instrument.symbol}`);
          logger.warn(
            {
              symbol: instrument.symbol,
              exchange,
              errorName: error instanceof Error ? error.name : 'UnknownError',
              errorMessage: error instanceof Error ? error.message : String(error),
              ...(typeof error === 'object' && error !== null && 'code' in error
                ? { errorCode: String(error.code) }
                : {}),
              ...(typeof error === 'object' && error !== null && 'statusCode' in error
                ? { statusCode: Number(error.statusCode) }
                : {}),
            },
            'financial_screener_instrument_ingestion_failed',
          );
          return null;
        }
      });

      const successful = processed.filter(
        (item): item is { symbol: string; rows: ScreenerMetricRow[] } => item !== null,
      );
      await upsertScreenerMetrics(successful.flatMap((item) => item.rows));
      processedCount += successful.length;
      logger.info(
        { exchange, processedCount, batchCount: batch.length, failures: failureCount },
        'Financial screener ingestion progress',
      );
    }

    const exchangeProcessed = instruments.length;
    const completed =
      universe.length > 0 && exchangeFailureCount === 0 && exchangeProcessed === universe.length;
    await updateScreenerCoverage({
      exchange: exchange as 'NSE' | 'BSE',
      expectedInstruments: universe.length,
      refreshCompleted: completed,
    });
  }

  logger.info(
    {
      processedCount,
      failureCount,
      failedSymbols: failedSymbols.slice(0, 50),
      failedSymbolsTruncated: failedSymbols.length > 50,
      exchangesWithoutUniverse,
    },
    'Financial screener ingestion finished',
  );
  if (failureCount > 0 || exchangesWithoutUniverse.length > 0) {
    const missingUniverseMessage =
      exchangesWithoutUniverse.length > 0
        ? `No instrument universe was found for ${exchangesWithoutUniverse.join(', ')}. `
        : '';
    throw new Error(
      `${failureCount} company financial record(s) failed. ${missingUniverseMessage}Coverage is marked incomplete.`,
    );
  }
}

main().catch((error: unknown) => {
  logger.error(
    {
      errorName: error instanceof Error ? error.name : 'UnknownError',
      errorMessage: error instanceof Error ? error.message : String(error),
    },
    'Financial screener ingestion failed',
  );
  process.exitCode = 1;
});
