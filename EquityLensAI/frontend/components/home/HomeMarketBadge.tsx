'use client';

import { useMarketOverview, useMarketProviders } from '@/hooks/useMarket';
import { useAppPreferences } from '@/hooks/useAppPreferences';

export function HomeMarketBadge() {
  const { defaultMarket } = useAppPreferences();
  const market = defaultMarket ?? 'nse';
  const { data: overview, isError } = useMarketOverview(market);
  const { data: providers } = useMarketProviders();

  const anyConfigured = providers?.providers?.some((p) => p.configured) ?? false;
  const live =
    !isError &&
    anyConfigured &&
    overview &&
    overview.freshness !== 'unavailable' &&
    overview.freshness !== 'stale';

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        live
          ? 'border-sky-500/30 bg-sky-500/20 text-sky-300'
          : 'border-amber-500/30 bg-amber-500/15 text-amber-200'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-sky-400 animate-pulse' : 'bg-amber-400'}`} />
      {live ? 'Market data connected' : 'Market data limited or offline'}
    </div>
  );
}