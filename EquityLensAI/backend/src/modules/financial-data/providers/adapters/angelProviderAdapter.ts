import { angelProvider } from '../../../../market/providers/angel/index.js';
import type { FinancialDataProviderAdapter } from '../provider.interface.js';
import type { ProviderCapability, ProviderHealth } from '../provider.types.js';

export const angelProviderAdapter: FinancialDataProviderAdapter = {
  providerCode: 'angel_smartapi',
  displayName: angelProvider.name,
  capabilities(): ProviderCapability[] {
    return ['stock_master', 'symbol_mapping', 'quotes', 'historical_prices'];
  },
  isConfigured(): boolean {
    return angelProvider.isConfigured();
  },
  async checkHealth(): Promise<ProviderHealth> {
    const configured = angelProvider.isConfigured();
    return {
      providerCode: 'angel_smartapi',
      configured,
      status: configured ? 'healthy' : 'unconfigured',
      lastCheckedAt: new Date().toISOString(),
      message: configured ? undefined : 'Angel SmartAPI credentials are not configured',
    };
  },
};