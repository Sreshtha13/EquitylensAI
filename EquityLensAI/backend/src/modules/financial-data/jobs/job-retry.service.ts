export function computeBackoffMs(attemptCount: number): number {
  const base = 1000;
  const max = 300_000;
  const exp = Math.min(base * 2 ** Math.max(attemptCount - 1, 0), max);
  const jitter = Math.floor(Math.random() * 500);
  return exp + jitter;
}

export function nextRetryIso(attemptCount: number): string {
  return new Date(Date.now() + computeBackoffMs(attemptCount)).toISOString();
}