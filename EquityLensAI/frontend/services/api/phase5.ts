import { apiClient } from './client';
import type {
  BrokerAccount,
  DividendEvent,
  DividendReceipt,
  PortfolioHolding,
  PortfolioPerformanceRange,
  PortfolioTwrResult,
  PortfolioXirrResult,
  InvestmentEvent,
  EventSubscription,
  EventReminder,
  InvestmentEventType,
} from '@equitylensai/shared';

export type PortfolioDividendSummary = {
  totalReceived: number;
  bySymbol: Array<{ symbol: string; exchange: string; total: number }>;
  receipts: DividendReceipt[];
  upcoming: DividendEvent[];
};

export type PortfolioRiskReport = {
  concentration: {
    topHoldingWeight: number | null;
    top5Weight: number | null;
    top10Weight: number | null;
  };
  limitations: string[];
};

export type PortfolioCapitalGainsReport = {
  financialYear: string;
  totalStcg: number;
  totalLtcg: number;
  disclaimer: string;
  status: string;
  ruleVersionCode: string | null;
};

export async function getPortfolioXirr(portfolioId: string): Promise<PortfolioXirrResult> {
  return apiClient.get(`/api/v1/portfolios/${portfolioId}/performance/xirr`);
}

export async function getPortfolioTwr(
  portfolioId: string,
  range: PortfolioPerformanceRange = '1Y',
): Promise<PortfolioTwrResult> {
  return apiClient.get(
    `/api/v1/portfolios/${portfolioId}/performance/twr?range=${encodeURIComponent(range)}`,
  );
}

export async function getPortfolioRisk(portfolioId: string): Promise<PortfolioRiskReport> {
  return apiClient.get(`/api/v1/portfolios/${portfolioId}/risk`);
}

export async function getCapitalGains(
  portfolioId: string,
  financialYear?: string,
): Promise<PortfolioCapitalGainsReport> {
  const q = financialYear ? `?financialYear=${encodeURIComponent(financialYear)}` : '';
  return apiClient.get(`/api/v1/portfolios/${portfolioId}/tax/capital-gains${q}`);
}

export async function getDividendSummary(portfolioId: string): Promise<PortfolioDividendSummary> {
  return apiClient.get(`/api/v1/portfolios/${portfolioId}/dividends`);
}

export async function listBrokers(portfolioId: string): Promise<BrokerAccount[]> {
  return apiClient.get(`/api/v1/portfolios/${portfolioId}/brokers`);
}

export async function createBroker(
  portfolioId: string,
  body: { brokerName: string; accountLabel?: string; isPrimary?: boolean },
): Promise<BrokerAccount> {
  return apiClient.post(`/api/v1/portfolios/${portfolioId}/brokers`, body);
}

export async function listCalendarEvents(params?: {
  from?: string;
  to?: string;
  symbol?: string;
}): Promise<{ events: InvestmentEvent[] }> {
  const search = new URLSearchParams();
  if (params?.from) search.set('from', params.from);
  if (params?.to) search.set('to', params.to);
  if (params?.symbol) search.set('symbol', params.symbol);
  const qs = search.toString();
  return apiClient.get(`/api/v1/calendar/events${qs ? `?${qs}` : ''}`);
}

export async function listCalendarSubscriptions(): Promise<EventSubscription[]> {
  return apiClient.get('/api/v1/calendar/subscriptions');
}

export async function listCalendarReminders(): Promise<EventReminder[]> {
  return apiClient.get('/api/v1/calendar/reminders');
}

export async function createCalendarReminder(body: {
  eventId: string;
  remindAt: string;
}): Promise<EventReminder> {
  return apiClient.post('/api/v1/calendar/reminders', body);
}

export async function upsertCalendarSubscription(body: {
  symbol: string;
  exchange: string;
  eventTypes: InvestmentEventType[];
  enabled?: boolean;
}): Promise<EventSubscription> {
  return apiClient.post('/api/v1/calendar/subscriptions', body);
}

export async function ingestCalendarEvents(
  symbol: string,
  exchange = 'NSE',
): Promise<{ ingested: number; events: InvestmentEvent[] }> {
  return apiClient.get(
    `/api/v1/calendar/events/ingest/${encodeURIComponent(symbol)}?exchange=${encodeURIComponent(exchange)}`,
  );
}

export async function getPortfolioTaxLots(portfolioId: string): Promise<{ lots: unknown[] }> {
  return apiClient.get(`/api/v1/portfolios/${portfolioId}/tax/lots`);
}

export async function getConsolidatedHoldings(portfolioId: string): Promise<{
  consolidated: PortfolioHolding[];
  byBroker: Record<string, PortfolioHolding[]>;
}> {
  return apiClient.get(`/api/v1/portfolios/${portfolioId}/holdings/consolidated`);
}

export async function getImportReconciliation(portfolioId: string): Promise<{
  status: string;
  issues: string[];
  holdingsCount: number;
}> {
  return apiClient.get(`/api/v1/portfolios/${portfolioId}/import/reconciliation`);
}