import { postgrestRequest } from '../../../db/postgrest.js';
import { shouldUseMemoryPersistence, isDurableStoreConfigured } from '../../../db/persistence.js';
import { marketService } from '../../../market/marketService.js';
import { angelProvider } from '../../../market/providers/angel/index.js';
import { yahooProvider } from '../../../market/providers/yahoo/index.js';
import type { DataProviderRecord } from '../types.js';

type ProviderDbRow = {
  id: string;
  name: string;
  provider_code: string;
  provider_type: string;
  status: string;
  priority: number;
};

const RUNTIME_CONFIGURED: Record<string, () => boolean> = {
  angel_smartapi: () => angelProvider.isConfigured(),
  yahoo_finance: () => true,
  nse_announcements: () => true,
  bse_announcements: () => true,
  google_news_rss: () => true,
};

function configuredForCode(code: string): boolean {
  const fn = RUNTIME_CONFIGURED[code];
  if (fn) return fn();
  return false;
}

const MEMORY_PROVIDERS: DataProviderRecord[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Angel One SmartAPI',
    providerCode: 'angel_smartapi',
    providerType: 'broker',
    status: 'active',
    priority: 10,
    configured: angelProvider.isConfigured(),
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Yahoo Finance',
    providerCode: 'yahoo_finance',
    providerType: 'market',
    status: 'active',
    priority: 50,
    configured: true,
  },
];

export class DataProviderRepository {
  async listActive(): Promise<DataProviderRecord[]> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return MEMORY_PROVIDERS;
    }

    const { data } = await postgrestRequest<ProviderDbRow[]>(
      'data_providers?status=eq.active&order=priority.asc&select=id,name,provider_code,provider_type,status,priority',
    );

    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      providerCode: row.provider_code,
      providerType: row.provider_type,
      status: row.status,
      priority: row.priority,
      configured: configuredForCode(row.provider_code),
    }));
  }

  /** Merges DB registry with legacy market provider status for backward compatibility. */
  async listWithMarketStatus(): Promise<{
    registry: DataProviderRecord[];
    marketProviders: ReturnType<typeof marketService.listProviders>;
  }> {
    return {
      registry: await this.listActive(),
      marketProviders: marketService.listProviders(),
    };
  }
}

export const dataProviderRepository = new DataProviderRepository();