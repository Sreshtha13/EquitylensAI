export const PROVIDER_CAPABILITIES = [
  'stock_master',
  'symbol_mapping',
  'quotes',
  'historical_prices',
  'quarterly_financial_statements',
  'annual_financial_statements',
  'shareholding',
  'corporate_announcements',
  'corporate_actions',
  'news',
  'sector_classification',
] as const;

export type ProviderCapability = (typeof PROVIDER_CAPABILITIES)[number];

export type ProviderHealthStatus = 'healthy' | 'degraded' | 'unavailable' | 'unconfigured';

export type ProviderHealth = {
  providerCode: string;
  status: ProviderHealthStatus;
  configured: boolean;
  lastCheckedAt: string;
  message?: string | undefined;
};

export class ProviderCapabilityError extends Error {
  constructor(
    readonly providerCode: string,
    readonly capability: ProviderCapability,
  ) {
    super(`Provider ${providerCode} does not support capability ${capability}`);
    this.name = 'ProviderCapabilityError';
  }
}