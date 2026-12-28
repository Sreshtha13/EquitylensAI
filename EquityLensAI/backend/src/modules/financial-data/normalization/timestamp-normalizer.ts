export function toUtcIso(input: string | Date): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid timestamp: ${input}`);
  }
  return d.toISOString();
}

export function toTradingDateUtc(input: string | Date): string {
  return toUtcIso(input).slice(0, 10);
}