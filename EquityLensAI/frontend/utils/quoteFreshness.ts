import type { DataFreshness } from '@/types';

export type FreshnessDisplay = {
  label: string;
  variant: 'live' | 'delayed' | 'stale' | 'unknown';
  pulse: boolean;
};

export function displayQuoteFreshness(input: {
  freshness?: DataFreshness | string | null;
  isStale?: boolean;
  observedAt?: string | null;
}): FreshnessDisplay {
  const { freshness, isStale, observedAt } = input;

  if (isStale || freshness === 'stale') {
    return { label: 'Stale', variant: 'stale', pulse: false };
  }
  if (freshness === 'delayed' || freshness === 'eod') {
    return { label: freshness === 'eod' ? 'End of day' : 'Delayed', variant: 'delayed', pulse: false };
  }
  if (freshness === 'live') {
    if (observedAt) {
      const ageMs = Date.now() - new Date(observedAt).getTime();
      if (ageMs > 30 * 60 * 1000) {
        return { label: 'Last quote', variant: 'delayed', pulse: false };
      }
    }
    return { label: 'Live', variant: 'live', pulse: true };
  }
  if (freshness === 'unavailable') {
    return { label: 'Unavailable', variant: 'unknown', pulse: false };
  }
  return { label: freshness ? String(freshness) : 'Unknown', variant: 'unknown', pulse: false };
}