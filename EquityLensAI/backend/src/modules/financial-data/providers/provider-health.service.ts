import { financialDataProviderRegistry } from './provider.registry.js';
import { dataProviderRepository } from '../repositories/dataProviderRepository.js';
import type { ProviderHealth } from './provider.types.js';

export class ProviderHealthService {
  async aggregateHealth(): Promise<ProviderHealth[]> {
    const registryRows = await dataProviderRepository.listActive();
    const runtime = await Promise.all(
      financialDataProviderRegistry.list().map((adapter) => adapter.checkHealth()),
    );
    const runtimeByCode = new Map(runtime.map((h) => [h.providerCode, h]));

    return registryRows.map((row) => {
      const live = runtimeByCode.get(row.providerCode);
      if (live) return live;
      return {
        providerCode: row.providerCode,
        configured: row.configured,
        status: row.configured ? 'degraded' : 'unconfigured',
        lastCheckedAt: new Date().toISOString(),
        message: 'Registry entry without runtime adapter',
      };
    });
  }
}

export const providerHealthService = new ProviderHealthService();