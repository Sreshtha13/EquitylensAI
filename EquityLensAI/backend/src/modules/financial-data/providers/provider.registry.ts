import { AppError } from '../../../utils/appError.js';
import type { FinancialDataProviderAdapter } from './provider.interface.js';
import type { ProviderCapability } from './provider.types.js';
import { ProviderCapabilityError } from './provider.types.js';
import { angelProviderAdapter } from './adapters/angelProviderAdapter.js';
import { yahooProviderAdapter } from './adapters/yahooProviderAdapter.js';
import { nseAnnouncementsAdapter } from './adapters/nseAnnouncementsAdapter.js';
import { bseAnnouncementsAdapter } from './adapters/bseAnnouncementsAdapter.js';
import { googleNewsAdapter } from './adapters/googleNewsAdapter.js';

const ADAPTERS: FinancialDataProviderAdapter[] = [
  angelProviderAdapter,
  yahooProviderAdapter,
  nseAnnouncementsAdapter,
  bseAnnouncementsAdapter,
  googleNewsAdapter,
];

const byCode = new Map(ADAPTERS.map((a) => [a.providerCode, a]));

export class FinancialDataProviderRegistry {
  list(): FinancialDataProviderAdapter[] {
    return [...ADAPTERS];
  }

  get(providerCode: string): FinancialDataProviderAdapter {
    const adapter = byCode.get(providerCode);
    if (!adapter) {
      throw new AppError('PROVIDER_UNKNOWN', `Unknown data provider: ${providerCode}`, 400);
    }
    return adapter;
  }

  getForCapability(capability: ProviderCapability): FinancialDataProviderAdapter {
    const candidates = ADAPTERS.filter((a) => a.capabilities().includes(capability));
    const configured = candidates.filter((a) => a.isConfigured());
    const chosen = configured[0] ?? candidates[0];
    if (!chosen) {
      throw new AppError(
        'PROVIDER_UNAVAILABLE',
        `No provider registered for capability ${capability}`,
        503,
      );
    }
    if (!chosen.capabilities().includes(capability)) {
      throw new ProviderCapabilityError(chosen.providerCode, capability);
    }
    return chosen;
  }
}

export const financialDataProviderRegistry = new FinancialDataProviderRegistry();