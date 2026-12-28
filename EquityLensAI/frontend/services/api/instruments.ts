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