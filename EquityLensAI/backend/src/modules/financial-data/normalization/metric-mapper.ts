/** Canonical metric codes stored in financial_metrics */
export const CANONICAL_METRIC_CODES = [
  'total_revenue',
  'ebitda',
  'net_income',
  'basic_eps',
  'total_assets',
  'total_debt',
  'operating_cash_flow',
  'roe',
  'roce',
] as const;

export type CanonicalMetricCode = (typeof CANONICAL_METRIC_CODES)[number];

export function mapScreenerFieldToCanonical(field: string): CanonicalMetricCode | null {
  const map: Record<string, CanonicalMetricCode> = {
    revenue: 'total_revenue',
    net_income: 'net_income',
    roe: 'roe',
    roce: 'roce',
  };
  return map[field] ?? null;
}