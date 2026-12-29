import { NseAnnouncementsProvider } from '../../../../news/providers/nseAnnouncementsProvider.js';
import type { FinancialDataProviderAdapter } from '../provider.interface.js';
import type { ProviderCapability, ProviderHealth } from '../provider.types.js';

const nse = new NseAnnouncementsProvider();

export const nseAnnouncementsAdapter: FinancialDataProviderAdapter = {
  providerCode: 'nse_announcements',
  displayName: nse.name,
  capabilities(): ProviderCapability[] {
    return ['corporate_announcements'];
  },
  isConfigured(): boolean {
    return nse.isConfigured();
  },
  async checkHealth(): Promise<ProviderHealth> {
    const h = await nse.getHealth();
    return {
      providerCode: 'nse_announcements',
      configured: true,
      status: h.status === 'operational' ? 'healthy' : 'degraded',
      lastCheckedAt: new Date().toISOString(),
      message: h.lastError ?? undefined,
    };
  },
};