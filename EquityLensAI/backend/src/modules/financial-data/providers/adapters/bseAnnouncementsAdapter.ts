import { BseAnnouncementsProvider } from '../../../../news/providers/bseAnnouncementsProvider.js';
import type { FinancialDataProviderAdapter } from '../provider.interface.js';
import type { ProviderCapability, ProviderHealth } from '../provider.types.js';

const bse = new BseAnnouncementsProvider();

export const bseAnnouncementsAdapter: FinancialDataProviderAdapter = {
  providerCode: 'bse_announcements',
  displayName: bse.name,
  capabilities(): ProviderCapability[] {
    return ['corporate_announcements'];
  },
  isConfigured(): boolean {
    return bse.isConfigured();
  },
  async checkHealth(): Promise<ProviderHealth> {
    const h = await bse.getHealth();
    return {
      providerCode: 'bse_announcements',
      configured: true,
      status: h.status === 'operational' ? 'healthy' : 'degraded',
      lastCheckedAt: new Date().toISOString(),
      message: h.lastError ?? undefined,
    };
  },
};