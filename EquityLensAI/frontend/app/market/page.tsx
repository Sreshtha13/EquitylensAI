'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { MarketOverviewBar } from '@/components/market/MarketOverviewBar';
import { MarketIntelligencePanel } from '@/components/market/MarketIntelligencePanel';
import { InstrumentSearch } from '@/components/market/InstrumentSearch';
import { QuoteCard } from '@/components/market/QuoteCard';
import { HistoricalCandles } from '@/components/market/HistoricalCandles';
import type { InstrumentSummary, Market } from '@/types';

type OverviewMarket = 'nse' | 'us';

const QUICK_PICKS: Record<OverviewMarket, Array<{ symbol: string; exchange: string }>> = {
  nse: [
    { symbol: 'TCS', exchange: 'NSE' },
    { symbol: 'INFY', exchange: 'NSE' },
    { symbol: 'HDFCBANK', exchange: 'NSE' },
    { symbol: 'RELIANCE', exchange: 'NSE' },
    { symbol: 'SBIN', exchange: 'NSE' },
  ],
  us: [
    { symbol: 'AAPL', exchange: 'NASDAQ' },
    { symbol: 'MSFT', exchange: 'NASDAQ' },
    { symbol: 'NVDA', exchange: 'NASDAQ' },
    { symbol: 'GOOGL', exchange: 'NASDAQ' },
  ],
};

type SelectedStock = { symbol: string; exchange: string };

function MarketPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [market, setMarket] = useState<OverviewMarket>('nse');
  const [selectedStock, setSelectedStock] = useState<SelectedStock | null>(null);

  useEffect(() => {
    const symbolParam = searchParams.get('symbol');
    if (!symbolParam) {
      setSelectedStock(null);
      return;
    }
    const exchangeParam = searchParams.get('exchange') ?? (market === 'us' ? 'NASDAQ' : 'NSE');
    setSelectedStock({
      symbol: symbolParam.toUpperCase(),
      exchange: exchangeParam.toUpperCase(),
    });
  }, [searchParams, market]);

  const selectStock = useCallback(
    (symbol: string, exchange: string) => {
      const next = { symbol: symbol.toUpperCase(), exchange: exchange.toUpperCase() };
      setSelectedStock(next);
      const params = new URLSearchParams();
      params.set('symbol', next.symbol);
      params.set('exchange', next.exchange);
      router.replace(`/market?${params.toString()}`, { scroll: false });
    },
    [router],
  );

  const handleSelectInstrument = (item: InstrumentSummary) => {
    selectStock(item.symbol, item.exchange);
    if (item.market === 'us' || item.market === 'nse') {
      setMarket(item.market as OverviewMarket);
    }
  };

  const handleQuickPick = (pick: { symbol: string; exchange: string }) => {
    selectStock(pick.symbol, pick.exchange);
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Markets
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
          Live indices and quotes from verified providers. Pick a symbol to load the quote and
          history — nothing is pre-selected.
        </p>
      </div>

      <section className="rounded-2xl border border-white/10 bg-gradient-to-b from-slate-900/80 to-slate-950/90 p-5 shadow-xl sm:p-6">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Symbol lookup
        </label>
        <div className="mt-3">
          <InstrumentSearch
            onSelect={handleSelectInstrument}
            {...(selectedStock ? { selectedSymbol: selectedStock.symbol } : {})}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Quick picks
          </span>
          {QUICK_PICKS[market].map((pick) => {
            const active =
              selectedStock?.symbol === pick.symbol &&
              selectedStock?.exchange === pick.exchange;
            return (
              <button
                key={`${pick.exchange}-${pick.symbol}`}
                type="button"
                onClick={() => handleQuickPick(pick)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-sky-500/40 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                {pick.symbol}
              </button>
            );
          })}
        </div>
      </section>

      <MarketOverviewBar market={market} onMarketChange={setMarket} />
      <MarketIntelligencePanel market={market} />

      {selectedStock ? (
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-400">
              Showing{' '}
              <span className="font-semibold text-white">{selectedStock.symbol}</span>
              <span className="text-slate-500"> · {selectedStock.exchange}</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedStock(null);
                router.replace('/market', { scroll: false });
              }}
              className="text-xs font-medium text-slate-400 hover:text-white"
            >
              Clear selection
            </button>
          </div>
          <QuoteCard symbol={selectedStock.symbol} exchange={selectedStock.exchange} />
          <HistoricalCandles symbol={selectedStock.symbol} exchange={selectedStock.exchange} />
        </div>
      ) : (
        <section className="rounded-2xl border border-dashed border-white/15 bg-slate-900/40 px-6 py-12 text-center">
          <div className="mx-auto max-w-md">
            <p className="text-base font-semibold text-slate-200">No symbol selected</p>
            <p className="mt-2 text-sm text-slate-400">
              Search above or tap a quick pick to load live quote, OHLCV, and candle history.
              Index cards above always reflect the active market (NSE or US).
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/stocks"
                className="rounded-lg border border-white/10 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Browse stocks
              </Link>
              <Link
                href="/screener"
                className="rounded-lg border border-sky-500/30 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
              >
                Open screener
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default function MarketPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-6 py-10 text-sm text-slate-400">Loading markets…</div>
      }
    >
      <MarketPageContent />
    </Suspense>
  );
}