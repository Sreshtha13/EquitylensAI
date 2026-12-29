import { apiClient, getAuthToken } from './client';
import { getFrontendEnv } from '@/lib/env';
import type {
  CopilotEvidenceItem,
  CopilotTurnResponse,
  DocumentExtraction,
  DocumentUpload,
  RedFlag,
  RedFlagSummary,
  ResearchMessage,
  ResearchSession,
  ValuationCalculationResult,
  ValuationFinancialInputs,
  ValuationModel,
} from '@equitylensai/shared';

export async function listCopilotSessions() {
  return apiClient.get<{ sessions: ResearchSession[] }>('/api/v1/copilot/sessions');
}

export async function createCopilotSession(body: {
  symbol: string;
  exchange?: string;
  title?: string;
}) {
  return apiClient.post<ResearchSession>('/api/v1/copilot/sessions', body);
}

export async function getCopilotSession(id: string) {
  return apiClient.get<{
    session: ResearchSession;
    messages: ResearchMessage[];
    evidence: CopilotEvidenceItem[];
  }>(`/api/v1/copilot/sessions/${id}`);
}

export async function deleteCopilotSession(id: string) {
  return apiClient.delete<{ deleted: boolean }>(`/api/v1/copilot/sessions/${id}`);
}

export async function sendCopilotMessage(
  id: string,
  body: { question: string; symbol?: string; documentId?: string },
) {
  return apiClient.post<CopilotTurnResponse>(`/api/v1/copilot/sessions/${id}/messages`, body);
}

export async function uploadCopilotDocument(file: File, symbol?: string, exchange?: string) {
  const { NEXT_PUBLIC_API_URL } = getFrontendEnv();
  const form = new FormData();
  form.append('file', file);
  if (symbol) form.append('symbol', symbol);
  if (exchange) form.append('exchange', exchange);
  const token = getAuthToken();
  const response = await fetch(`${NEXT_PUBLIC_API_URL.replace(/\/$/, '')}/api/v1/copilot/documents`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const payload = (await response.json()) as {
    success: boolean;
    data?: { upload: DocumentUpload; extraction: DocumentExtraction };
    error?: { message: string };
  };
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.error?.message ?? 'Upload failed');
  }
  return payload.data;
}

export async function listCopilotDocuments() {
  return apiClient.get<{ documents: DocumentUpload[] }>('/api/v1/copilot/documents');
}

export async function analyzeQuarterly(symbol: string, exchange = 'NSE') {
  return apiClient.post<Record<string, unknown>>('/api/v1/copilot/analysis/quarterly', {
    symbol,
    exchange,
  });
}

export async function analyzeBullBear(symbol: string, exchange = 'NSE') {
  return apiClient.post<Record<string, unknown>>('/api/v1/copilot/analysis/bull-bear', {
    symbol,
    exchange,
  });
}

export async function explainFinancialMetric(
  symbol: string,
  metric: string,
  exchange = 'NSE',
) {
  return apiClient.post<Record<string, unknown>>('/api/v1/copilot/analysis/explain', {
    symbol,
    exchange,
    metric,
  });
}

export async function analyzeCopilotPeers(symbol: string, exchange = 'NSE') {
  return apiClient.post<Record<string, unknown>>('/api/v1/copilot/analysis/peers', {
    symbol,
    exchange,
  });
}

export async function analyzeCopilotRisk(symbol: string, exchange = 'NSE') {
  return apiClient.post<Record<string, unknown>>('/api/v1/copilot/analysis/risk', {
    symbol,
    exchange,
  });
}

export async function getRiskSummary(companyId: string) {
  return apiClient.get<RedFlagSummary>(`/api/v1/risk/company/${encodeURIComponent(companyId)}`);
}

export async function evaluateRisk(companyId: string) {
  return apiClient.post<{ flags: RedFlag[] }>(
    `/api/v1/risk/company/${encodeURIComponent(companyId)}/evaluate`,
  );
}

export async function getValuationInputs(companyId: string, exchange = 'NSE') {
  return apiClient.get<ValuationFinancialInputs>(
    `/api/v1/valuation/company/${encodeURIComponent(companyId)}/financial-inputs?exchange=${exchange}`,
  );
}

export async function listValuationModels() {
  return apiClient.get<{ models: ValuationModel[] }>('/api/v1/valuation/models');
}

export async function createValuationModel(body: {
  symbol: string;
  exchange?: string;
  name?: string;
  method?: string;
}) {
  return apiClient.post<
    ValuationModel & {
      assumptions: Record<string, unknown>;
      scenarios: Record<string, unknown>;
      snapshot: ValuationFinancialInputs | null;
    }
  >('/api/v1/valuation/models', body);
}

export async function getValuationModel(id: string) {
  return apiClient.get<
    ValuationModel & {
      assumptions: Record<string, unknown>;
      scenarios: Record<string, unknown>;
      result: ValuationCalculationResult | null;
      snapshot: ValuationFinancialInputs | null;
    }
  >(`/api/v1/valuation/models/${id}`);
}

export async function updateValuationModel(
  id: string,
  body: { name?: string; method?: string; assumptions?: Record<string, unknown> },
) {
  return apiClient.patch<ValuationModel & { assumptions: Record<string, unknown> }>(
    `/api/v1/valuation/models/${id}`,
    body,
  );
}

export async function calculateValuationModel(id: string, assumptions?: Record<string, unknown>) {
  return apiClient.post<{
    result: ValuationCalculationResult;
    inputs: ValuationFinancialInputs;
    model: ValuationModel & { assumptions: Record<string, unknown> };
  }>(`/api/v1/valuation/models/${id}/calculate`, assumptions ? { assumptions } : {});
}

export async function reproduceValuationModel(id: string) {
  return apiClient.post<{
    result: ValuationCalculationResult;
    inputs: ValuationFinancialInputs;
  }>(`/api/v1/valuation/models/${id}/reproduce`);
}

export async function runValuationSensitivity(id: string) {
  return apiClient.post<{
    waccVsTerminalGrowth: { waccValues: number[]; growthValues: number[]; values: Array<Array<number | null>> };
    revenueGrowthVsEbitMargin: {
      revenueGrowthValues: number[];
      marginValues: number[];
      values: Array<Array<number | null>>;
    };
  }>(`/api/v1/valuation/models/${id}/sensitivity`);
}

export async function runValuationScenarios(id: string) {
  return apiClient.post<
    Record<
      string,
      {
        source: string;
        assumptions: Record<string, unknown>;
        result: ValuationCalculationResult;
      }
    >
  >(`/api/v1/valuation/models/${id}/scenarios`);
}

export async function getValuationPeers(
  companyId: string,
  exchange = 'NSE',
  include: string[] = [],
  exclude: string[] = [],
) {
  const params = new URLSearchParams({ exchange });
  if (include.length) params.set('include', include.join(','));
  if (exclude.length) params.set('exclude', exclude.join(','));
  return apiClient.get<{
    comparison: { warnings: string[]; companies: Array<{ symbol: string; exchange: string; currency?: string }> };
    skippedMixedCurrency: string[];
  }>(`/api/v1/valuation/company/${encodeURIComponent(companyId)}/peers?${params.toString()}`);
}
