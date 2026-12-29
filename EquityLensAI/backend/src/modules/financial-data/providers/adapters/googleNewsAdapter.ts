import { GoogleNewsProvider } from '../../../../news/providers/googleNewsProvider.js';
import type { FinancialDataProviderAdapter } from '../provider.interface.js';
import type { ProviderCapability, ProviderHealth } from '../provider.types.js';

const google = new GoogleNewsProvider();

export const googleNewsAdapter: FinancialDataProviderAdapter = {
  providerCode: 'google_news_rss',
  displayName: google.name,
  capabilities(): ProviderCapability[] {
    return ['news'];
  },
  isConfigured(): boolean {
    return google.isConfigured();
  },
  async checkHealth(): Promise<ProviderHealth> {
    const h = await google.getHealth();
    return {
      providerCode: 'google_news_rss',
      configured: true,
      status: h.status === 'operational' ? 'healthy' : 'degraded',
      lastCheckedAt: new Date().toISOString(),
      message: h.lastError ?? undefined,
    };
  },
};