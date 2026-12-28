export type CanonicalListing = {
  id: string;
  exchange: string;
  tradingSymbol: string;
  securityCode: string | null;
  series: string | null;
  listingStatus: string;
  validFrom: string;
  validTo: string | null;
};

export type CanonicalInstrument = {
  id: string;
  isin: string | null;
  name: string;
  companyName: string;
  instrumentType: string;
  sector: string | null;
  industry: string | null;
  status: string;
  listings: CanonicalListing[];
  createdAt: string;
  updatedAt: string;
};

export type DataProviderRecord = {
  id: string;
  name: string;
  providerCode: string;
  providerType: string;
  status: string;
  priority: number;
  configured: boolean;
};

export type InstrumentFreshnessSnapshot = {
  instrumentId: string;
  overallStatus: 'current' | 'delayed' | 'stale' | 'missing' | 'provider_unavailable';
  datasets: Array<{
    dataset: string;
    status: 'current' | 'delayed' | 'stale' | 'missing' | 'conflicted';
    lastSuccessfulIngestionAt: string | null;
    sourceProviderCode: string | null;
  }>;
  checkedAt: string;
};