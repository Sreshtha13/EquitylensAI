import { apiClient } from './client';
import type {
  FinancialAnalysis,
  FinancialHealthScore,
  SegmentFinancialsResponse,
  ValuationHistoryResponse,
} from '@/types';

export type GetFinancialAnalysisOptions = {
  exchange?: string | undefined;
  periods?: number | undefined;
  period?: 'annual' | 'quarterly' | 'ttm' | undefined;
  scope?: 'consolidated' | 'standalone' | undefined;
};

/**
 * Fetch the full financial analysis for a symbol.
 * Includes statements, calculated ratios, valuation multiples, and health score.
 */
export async function getFinancialAnalysis(
  symbol: string,
  options?: GetFinancialAnalysisOptions,
): Promise<FinancialAnalysis> {
  const params = new URLSearchParams();
  if (options?.exchange) params.set('exchange', options.exchange);
  if (options?.periods) params.set('periods', String(options.periods));
  if (options?.period) params.set('period', options.period);
  if (options?.scope) params.set('scope', options.scope);
  const qStr = params.toString() ? `?${params.toString()}` : '';

  return apiClient.get<FinancialAnalysis>(
    `/api/v1/financial/${encodeURIComponent(symbol)}/analysis${qStr}`,
  );
}

/**
 * Fetch only the financial health score for a symbol (lightweight).
 */
export async function getValuationHistory(
  symbol: string,
  exchange?: string,
  years = 5,
): Promise<ValuationHistoryResponse> {
  const params = new URLSearchParams();
  if (exchange) params.set('exchange', exchange);
  params.set('years', String(years));
  return apiClient.get<ValuationHistoryResponse>(
    `/api/v1/financial/${encodeURIComponent(symbol)}/valuation-history?${params.toString()}`,
  );
}

export async function getSegmentFinancials(
  symbol: string,
  exchange?: string,
): Promise<SegmentFinancialsResponse> {
  const params = new URLSearchParams();
  if (exchange) params.set('exchange', exchange);
  const qStr = params.toString() ? `?${params.toString()}` : '';
  return apiClient.get<SegmentFinancialsResponse>(
    `/api/v1/financial/${encodeURIComponent(symbol)}/segments${qStr}`,
  );
}

export async function getFinancialHealthScore(
  symbol: string,
  exchange?: string,
): Promise<FinancialHealthScore> {
  const params = new URLSearchParams();
  if (exchange) params.set('exchange', exchange);
  const qStr = params.toString() ? `?${params.toString()}` : '';

  return apiClient.get<FinancialHealthScore>(
    `/api/v1/financial/${encodeURIComponent(symbol)}/health-score${qStr}`,
  );
}
