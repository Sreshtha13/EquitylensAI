export type QuoteFreshness = 'live' | 'delayed' | 'stale';

const LIVE_MAX_AGE_MS = 60_000;
const DELAYED_MAX_AGE_MS = 15 * 60_000;
const NEWS_STALE_MS = 24 * 60 * 60 * 1000;

export function classifyQuoteFreshness(
  observedAt: string,
  nowMs = Date.now(),
): { freshness: QuoteFreshness; isStale: boolean } {
  const observedMs = Date.parse(observedAt);
  if (!Number.isFinite(observedMs)) {
    return { freshness: 'stale', isStale: true };
  }

  const age = nowMs - observedMs;
  if (age <= LIVE_MAX_AGE_MS) {
    return { freshness: 'live', isStale: false };
  }
  if (age <= DELAYED_MAX_AGE_MS) {
    return { freshness: 'delayed', isStale: false };
  }
  return { freshness: 'stale', isStale: true };
}

export function isRetrievedAtStale(retrievedAt: string | null | undefined, maxAgeMs = NEWS_STALE_MS): boolean {
  if (!retrievedAt) return true;
  const ts = Date.parse(retrievedAt);
  if (!Number.isFinite(ts)) return true;
  return Date.now() - ts > maxAgeMs;
}
