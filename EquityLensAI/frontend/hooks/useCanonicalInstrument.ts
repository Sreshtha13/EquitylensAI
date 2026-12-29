'use client';

import { useQuery } from '@tanstack/react-query';
import { getInstrumentFreshness, searchCanonicalInstruments } from '@/services/api/instruments';

export function useCanonicalInstrument(symbol: string, exchange: string, enabled = true) {
  const search = useQuery({
    queryKey: ['canonical-instrument', symbol, exchange],
    queryFn: () => searchCanonicalInstruments(symbol, exchange),
    enabled: enabled && Boolean(symbol),
    staleTime: 300_000,
  });

  const instrumentId = search.data?.items?.[0]?.id;

  const freshness = useQuery({
    queryKey: ['instrument-freshness', instrumentId],
    queryFn: () => getInstrumentFreshness(instrumentId!),
    enabled: Boolean(instrumentId),
    staleTime: 60_000,
  });

  return {
    instrument: search.data?.items?.[0],
    instrumentId,
    freshness: freshness.data,
    isLoading: search.isLoading || freshness.isLoading,
    error: search.error ?? freshness.error,
  };
}