import { yahooProvider } from '../../../../market/providers/yahoo/index.js';
import { yahooFinancialProvider } from '../../../../financial/providers/yahooFinancialProvider.js';
import type { FinancialDataProviderAdapter } from '../provider.interface.js';
import type { ProviderCapability, ProviderHealth } from '../provider.types.js';

export const yahooProviderAdapter: FinancialDataProviderAdapter = {
  providerCode: 'yahoo_finance',
  displayName: 'Yahoo Finance',
  capabilities(): ProviderCapability[] {
    return [
      'quotes',
      'historical_prices',
      'quarterly_financial_statements',
      'annual_financial_statements',
    ];
  },
  isConfigured(): boolean {
    return yahooProvider.isConfigured();
  },
  async checkHealth(): Promise<ProviderHealth> {
    return {
      providerCode: 'yahoo_finance',
      configured: true,
      status: 'healthy',
      lastCheckedAt: new Date().toISOString(),
      message: yahooFinancialProvider.isConfigured()
        ? undefined
        : 'Public Yahoo endpoints (unofficial); rate limits apply',
    };
  },
};