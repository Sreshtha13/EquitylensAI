import { apiClient } from './client';

export type InstrumentFreshnessSnapshot = {
  instrumentId: string;
  overallStatus: 'current' | 'delayed' | 'stale' | 'missing' | 'provider_unavailable';
  datasets: Array<{
    dataset: string;
    status: string;
    lastSuccessfulIngestionAt: string | null;
    sourceProviderCode: string | null;
  }>;
  checkedAt: string;
};

export type CanonicalInstrument = {
  id: string;
  isin: string | null;
  name: string;
  companyName: string;
  instrumentType: string;
  listings: Array<{
    id: string;
    exchange: string;
    tradingSymbol: string;
    listingStatus: string;
  }>;
};

export async function searchCanonicalInstruments(
  query: string,
  exchange?: string,
): Promise<{ items: CanonicalInstrument[]; total: number }> {
  const params = new URLSearchParams({ q: query });
  if (exchange) params.set('exchange', exchange);
  const data = await apiClient.get<{
    items: CanonicalInstrument[];
    total: number;
  }>(`/api/v1/instruments?${params.toString()}`);
  return { items: data.items, total: data.total };
}

export async function getInstrumentFreshness(
  instrumentId: string,
): Promise<InstrumentFreshnessSnapshot> {
  return apiClient.get<InstrumentFreshnessSnapshot>(
    `/api/v1/data/freshness/${encodeURIComponent(instrumentId)}`,
  );
}

export type InstrumentQuote = {
  instrumentId: string;
  symbol: string;
  exchange: string;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  previousClose: number | null;
  volume: number | null;
  source: string;
  freshness: string;
  isStale: boolean;
  retrievedAt: string;
  reconciliationStatus?: 'SKIPPED' | 'VERIFIED' | 'CONFLICTED';
};

export async function getInstrumentQuote(
  instrumentId: string,
  exchange?: string,
): Promise<InstrumentQuote> {
  const params = exchange ? `?exchange=${encodeURIComponent(exchange)}` : '';
  return apiClient.get<InstrumentQuote>(
    `/api/v1/instruments/${encodeURIComponent(instrumentId)}/quote${params}`,
  );
}