'use client';

import { useQuery } from '@tanstack/react-query';
import {
  getInstrumentFreshness,
  getInstrumentQuote,
  searchCanonicalInstruments,
  type CanonicalInstrument,
  type InstrumentQuote,
} from '@/services/api/instruments';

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

  const quote = useQuery({
    queryKey: ['instrument-quote', instrumentId, exchange],
    queryFn: () => getInstrumentQuote(instrumentId!, exchange),
    enabled: Boolean(instrumentId),
    staleTime: 10_000,
    refetchInterval: 15_000,
  });

  return {
    instrument: search.data?.items?.[0] as CanonicalInstrument | undefined,
    instrumentId,
    freshness: freshness.data,
    quote: quote.data as InstrumentQuote | undefined,
    isLoadingQuote: quote.isLoading,
    quoteError: quote.error,
    refetchQuote: quote.refetch,
    isLoading: search.isLoading || freshness.isLoading,
    error: search.error ?? freshness.error,
  };
}