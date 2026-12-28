import type { ProviderCapability, ProviderHealth } from './provider.types.js';

export interface FinancialDataProviderAdapter {
  readonly providerCode: string;
  readonly displayName: string;
  capabilities(): ProviderCapability[];
  isConfigured(): boolean;
  checkHealth(): Promise<ProviderHealth>;
}