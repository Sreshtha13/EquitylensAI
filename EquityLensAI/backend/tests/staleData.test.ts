import { describe, expect, it } from 'vitest';
import { staleDataService } from '../src/modules/financial-data/quality/stale-data.service.js';

describe('staleDataService', () => {
  it('classifies missing when no timestamp', () => {
    expect(staleDataService.classifyDataset('market_observations', null)).toBe('missing');
  });

  it('classifies current within policy window', () => {
    const now = new Date().toISOString();
    expect(staleDataService.classifyDataset('live_quote', now)).toBe('current');
  });

  it('classifies stale when older than policy', () => {
    const old = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    expect(staleDataService.classifyDataset('market_observations', old)).toBe('stale');
  });
});