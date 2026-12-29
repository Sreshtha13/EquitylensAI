'use client';

import { useState } from 'react';
import { useAppPreferences } from '@/hooks/useAppPreferences';
import { MarketOverviewBar } from '@/components/market/MarketOverviewBar';
import { InstrumentSearch } from '@/components/market/InstrumentSearch';
import { QuoteCard } from '@/components/market/QuoteCard';
import { HistoricalCandles } from '@/components/market/HistoricalCandles';
import type { InstrumentSummary } from '@/types';
import { useMarketOverview } from '@/hooks/useMarket';

function MarketIntelligenceExtras() {
  const { data: overview } = useMarketOverview('nse');
  if (!overview) return null;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-sm text-slate-300">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Market breadth</h3>
        <p className="mt-2">
          {overview.breadth?.status === 'available'
            ? `Advances ${overview.breadth.advances} / Declines ${overview.breadth.declines}`
            : `Breadth unavailable — ${overview.breadth?.universe ?? 'provider subset not loaded'}`}
        </p>
      </div>
      <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-sm text-slate-300">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Institutional flows</h3>
        <p className="mt-2 text-xs text-slate-400">{overview.institutionalActivity?.note}</p>
      </div>
    </div>
  );
}

export default function MarketPage() {
  const { defaultExchange } = useAppPreferences();
  const [selectedStock, setSelectedStock] = useState<{ symbol: string; exchange?: string }>(() => ({
    symbol: 'RELIANCE',
    exchange: defaultExchange === 'US' ? 'NASDAQ' : 'NSE',
  }));

  const handleSelectInstrument = (item: InstrumentSummary) => {
    setSelectedStock({
      symbol: item.symbol,
      exchange: item.exchange,
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10">
      {/* Page Title & Mission */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/20 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
          <span className="h-2 w-2 rounded-full bg-sky-400" />
          Phase 2 Market Infrastructure
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Real Market Intelligence
        </h1>
        <p className="mt-2 text-sm text-slate-400 max-w-2xl leading-relaxed">
          Production-grade market data streaming from verified providers (Angel One SmartAPI & Yahoo
          Finance). Every price, volume, and tick contains strict data provenance with zero mock or
          hallucinated values.
        </p>
      </div>

      {/* Market Overview Ticker */}
      <MarketOverviewBar />
      <MarketIntelligenceExtras />

      {/* Search Section */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Search Tradable Universe
        </label>
        <InstrumentSearch onSelect={handleSelectInstrument} selectedSymbol={selectedStock.symbol} />
      </div>

      {/* Active Quote Card */}
      <QuoteCard symbol={selectedStock.symbol} exchange={selectedStock.exchange} />

      {/* Historical Candle Data */}
      <HistoricalCandles symbol={selectedStock.symbol} exchange={selectedStock.exchange} />
    </div>
  );
}
