'use client';

import type { InstrumentFreshnessSnapshot } from '@/services/api/instruments';

type Props = {
  snapshot?: InstrumentFreshnessSnapshot | undefined;
  isLoading?: boolean;
  error?: Error | null;
};

const LABELS: Record<string, string> = {
  current: 'Data current',
  delayed: 'Delayed market data',
  stale: 'Stale data',
  missing: 'Missing datasets',
  provider_unavailable: 'Provider unavailable',
};

export function DataFreshnessBanner({ snapshot, isLoading, error }: Props) {
  if (isLoading) {
    return (
      <p className="text-xs text-slate-500" role="status">
        Checking data freshness…
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-xs text-amber-400" role="status">
        Freshness check unavailable
      </p>
    );
  }

  if (!snapshot) return null;

  const tone =
    snapshot.overallStatus === 'current'
      ? 'text-emerald-400'
      : snapshot.overallStatus === 'provider_unavailable' || snapshot.overallStatus === 'stale'
        ? 'text-amber-400'
        : 'text-slate-400';

  return (
    <p className={`text-xs ${tone}`} role="status">
      {LABELS[snapshot.overallStatus] ?? snapshot.overallStatus}
      <span className="text-slate-500">
        {' '}
        · checked {new Date(snapshot.checkedAt).toLocaleString()}
      </span>
    </p>
  );
}