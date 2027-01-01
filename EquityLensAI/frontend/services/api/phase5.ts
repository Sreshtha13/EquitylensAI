import { apiClient } from './client';
import type {
  BrokerAccount,
  PortfolioPerformanceRange,
  PortfolioTwrResult,
  PortfolioXirrResult,
  InvestmentEvent,
  EventSubscription,
  EventReminder,
} from '@equitylensai/shared';

export type PortfolioRiskResult = {
  concentration: {
    topHoldingWeight: number | null;
    top5Weight: number | null;
    top10Weight: number | null;
  };
  limitations: string[];
};

export type CapitalGainsResult = {
  financialYear: string;
  totalStcg: number;
  totalLtcg: number;
  ruleVersionCode: string | null;
  status: string;
  disclaimer: string;
};

export type DividendSummaryResult = {
  totalReceived: number;
};

export async function getPortfolioXirr(portfolioId: string): Promise<PortfolioXirrResult> {
  return apiClient.get<PortfolioXirrResult>(`/api/v1/portfolios/${portfolioId}/performance/xirr`);
}

export async function getPortfolioTwr(
  portfolioId: string,
  range: PortfolioPerformanceRange = '1Y',
): Promise<PortfolioTwrResult> {
  return apiClient.get<PortfolioTwrResult>(
    `/api/v1/portfolios/${portfolioId}/performance/twr?range=${encodeURIComponent(range)}`,
  );
}

export async function getPortfolioRisk(portfolioId: string): Promise<PortfolioRiskResult> {
  return apiClient.get<PortfolioRiskResult>(`/api/v1/portfolios/${portfolioId}/risk`);
}

export async function getCapitalGains(
  portfolioId: string,
  financialYear?: string,
): Promise<CapitalGainsResult> {
  const q = financialYear ? `?financialYear=${encodeURIComponent(financialYear)}` : '';
  return apiClient.get<CapitalGainsResult>(`/api/v1/portfolios/${portfolioId}/tax/capital-gains${q}`);
}

export async function getDividendSummary(portfolioId: string): Promise<DividendSummaryResult> {
  return apiClient.get<DividendSummaryResult>(`/api/v1/portfolios/${portfolioId}/dividends`);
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
  limit?: number;
}): Promise<{ events: InvestmentEvent[] }> {
  const search = new URLSearchParams();
  if (params?.from) search.set('from', params.from);
  if (params?.to) search.set('to', params.to);
  if (params?.symbol) search.set('symbol', params.symbol);
  if (params?.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return apiClient.get(`/api/v1/calendar/events${qs ? `?${qs}` : ''}`);
}

export async function listCalendarSubscriptions(): Promise<EventSubscription[]> {
  return apiClient.get('/api/v1/calendar/subscriptions');
}

export async function upsertCalendarSubscription(body: {
  symbol: string;
  exchange: string;
  eventTypes: string[];
  enabled?: boolean;
}): Promise<EventSubscription> {
  return apiClient.post('/api/v1/calendar/subscriptions', body);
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