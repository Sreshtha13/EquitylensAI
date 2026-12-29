export type FreshnessPolicy = {
  dataset: string;
  maxAgeMs: number;
};

const DEFAULT_POLICIES: FreshnessPolicy[] = [
  { dataset: 'live_quote', maxAgeMs: 60_000 },
  { dataset: 'market_observations', maxAgeMs: 36 * 60 * 60 * 1000 },
  { dataset: 'financial_statements', maxAgeMs: 120 * 24 * 60 * 60 * 1000 },
];

export class StaleDataService {
  classifyDataset(
    dataset: string,
    lastIngestionAt: string | null,
    policies: FreshnessPolicy[] = DEFAULT_POLICIES,
  ): 'current' | 'stale' | 'missing' {
    if (!lastIngestionAt) return 'missing';
    const policy = policies.find((p) => p.dataset === dataset) ?? {
      dataset,
      maxAgeMs: 24 * 60 * 60 * 1000,
    };
    const age = Date.now() - new Date(lastIngestionAt).getTime();
    return age <= policy.maxAgeMs ? 'current' : 'stale';
  }

  listPolicies(): FreshnessPolicy[] {
    return DEFAULT_POLICIES;
  }
}

export const staleDataService = new StaleDataService();