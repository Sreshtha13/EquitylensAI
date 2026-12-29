import type { ProviderCapability } from './provider.types.js';
import type { FinancialDataProviderAdapter } from './provider.interface.js';
import { financialDataProviderRegistry } from './provider.registry.js';

/** Thin facade for capability-based provider resolution (registry-backed). */
export const financialDataProviderFactory = {
  list(): FinancialDataProviderAdapter[] {
    return financialDataProviderRegistry.list();
  },

  get(providerCode: string): FinancialDataProviderAdapter {
    return financialDataProviderRegistry.get(providerCode);
  },

  forCapability(capability: ProviderCapability): FinancialDataProviderAdapter {
    return financialDataProviderRegistry.getForCapability(capability);
  },
};