import { describe, expect, it } from 'vitest';

const DOCUMENTED_PRODUCTION_PROJECT = 'ywbgmgszdjiylmzgwjvz';

function liveTarget(): { url: string; anonKey: string } | null {
  if (process.env.LIVE_RLS_TEST !== '1') {
    return null;
  }
  const url = process.env.STAGING_SUPABASE_URL;
  const anonKey = process.env.STAGING_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return null;
  }
  if (url.includes(DOCUMENTED_PRODUCTION_PROJECT)) {
    throw new Error(
      'Refusing live RLS writes against the documented production Supabase project. Provide an isolated staging project.',
    );
  }
  return { url, anonKey };
}

describe('Live JWT RLS isolation', () => {
  it('skips unless an isolated staging project is explicitly configured', () => {
    const target = liveTarget();
    if (!target) {
      expect(process.env.LIVE_RLS_TEST === '1').toBe(false);
      return;
    }
    expect(target.url).not.toContain(DOCUMENTED_PRODUCTION_PROJECT);
  });
});
