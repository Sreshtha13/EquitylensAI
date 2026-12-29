import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadEnv, resetEnvCache } from '../src/config/index.js';
import { resetAiRateLimitForTests } from '../src/middleware/aiRateLimit.js';
import { memoryCopilotStore } from '../src/ai/copilot/repository.js';
import { memoryRiskStore } from '../src/risk/repository.js';
import { memoryDocumentStore } from '../src/documents/repository.js';
import { clearMemoryDocuments } from '../src/documents/storage.js';
import { evaluateRedFlags } from '../src/risk/engine.js';
import { quarterlyTablesFromAnalysis } from '../src/ai/analysis/quarterlyAnalysis.js';
import {
  setCopilotTestClient,
  setCopilotTestRetriever,
} from '../src/ai/copilot/orchestrator.js';
import { validateCopilotModelResponse } from '../src/ai/copilot/validation.js';
import type { FinancialAnalysis, FinancialStatements } from '@equitylensai/shared';
import type { AiClient } from '../src/ai/common/types.js';
import PDFDocument from 'pdfkit';

const app = createApp();

function metric(value: number | null) {
  return {
    value,
    formula: 'test',
    unit: 'ratio' as const,
    periodEndDate: '2025-03-31',
    isBlended: false,
  };
}

function statement(overrides: Partial<FinancialStatements> & { periodEndDate: string; revenue: number | null; prior?: boolean }): FinancialStatements {
  const periodEndDate = overrides.periodEndDate;
  return {
    symbol: 'TEST',
    periodType: 'annual',
    periodEndDate,
    income: {
      symbol: 'TEST',
      periodType: 'annual',
      periodEndDate,
      currency: 'INR',
      totalRevenue: overrides.revenue,
      costOfRevenue: 50,
      grossProfit: 50,
      researchAndDevelopment: null,
      sellingGeneralAdministrative: null,
      totalOperatingExpenses: null,
      operatingIncome: overrides.revenue === null ? null : overrides.revenue * 0.2,
      interestExpense: 1,
      totalOtherIncomeExpense: null,
      incomeBeforeTax: 18,
      incomeTaxExpense: 4,
      netIncome: 14,
      basicEPS: 1,
      dilutedEPS: 1,
      basicSharesOutstanding: 10,
      dilutedSharesOutstanding: 10,
      ebitda: 25,
      source: 'fixture',
      retrievedAt: '2026-01-01T00:00:00.000Z',
    },
    balanceSheet: {
      symbol: 'TEST',
      periodType: 'annual',
      periodEndDate,
      currency: 'INR',
      cash: 20,
      shortTermInvestments: null,
      netReceivables: overrides.prior ? 10 : 20,
      inventory: overrides.prior ? 8 : 9,
      totalCurrentAssets: 40,
      longTermInvestments: null,
      propertyPlantEquipment: 50,
      goodwill: null,
      intangibleAssets: null,
      totalAssets: 100,
      shortTermDebt: 5,
      accountsPayable: 4,
      totalCurrentLiabilities: 15,
      longTermDebt: overrides.prior ? 10 : 20,
      totalLiabilities: 40,
      retainedEarnings: 20,
      totalStockholderEquity: 60,
      source: 'fixture',
      retrievedAt: '2026-01-01T00:00:00.000Z',
    },
    cashFlow: {
      symbol: 'TEST',
      periodType: 'annual',
      periodEndDate,
      currency: 'INR',
      netIncome: 14,
      deprecationAndAmortization: 5,
      changesInWorkingCapital: -1,
      operatingCashFlow: overrides.prior ? 12 : -3,
      capitalExpenditures: -4,
      investingCashFlow: -4,
      dividendsPaid: null,
      financingCashFlow: 0,
      freeCashFlow: 8,
      source: 'fixture',
      retrievedAt: '2026-01-01T00:00:00.000Z',
    },
    source: 'fixture',
    retrievedAt: '2026-01-01T00:00:00.000Z',
    isStale: false,
  };
}

function analysisFixture(): FinancialAnalysis {
  const latest = statement({ periodEndDate: '2025-03-31', revenue: 80 });
  const prior = statement({ periodEndDate: '2024-03-31', revenue: 90, prior: true });
  const older = statement({ periodEndDate: '2023-03-31', revenue: 100, prior: true });
  return {
    symbol: 'TEST',
    name: 'Test Co',
    currency: 'INR',
    latestAnnual: latest,
    ttm: null,
    annualHistory: [latest, prior, older],
    quarterlyHistory: [
      { ...latest, periodType: 'quarterly', periodEndDate: '2025-03-31' },
      { ...prior, periodType: 'quarterly', periodEndDate: '2024-12-31' },
      { ...older, periodType: 'quarterly', periodEndDate: '2024-09-30' },
      { ...older, periodType: 'quarterly', periodEndDate: '2024-06-30' },
      { ...older, periodType: 'quarterly', periodEndDate: '2024-03-31' },
    ],
    profitability: {
      grossMargin: metric(50),
      operatingMargin: metric(20),
      netMargin: metric(14),
      returnOnAssets: metric(10),
      returnOnEquity: metric(12),
      returnOnCapitalEmployed: metric(11),
      ebitdaMargin: metric(25),
    },
    liquidity: {
      currentRatio: metric(2),
      quickRatio: metric(1.5),
      cashRatio: metric(1),
      operatingCashFlowRatio: metric(1),
    },
    leverage: {
      debtToEquity: metric(0.4),
      debtToAssets: metric(0.2),
      equityMultiplier: metric(1.6),
      interestCoverageRatio: metric(10),
      netDebtToEbitda: metric(0.2),
    },
    cashFlow: {
      freeCashFlowMargin: metric(8),
      freeCashFlowYield: metric(null),
      operatingCashFlowToNetIncome: metric(0.4),
      capexToRevenue: metric(4),
    },
    growth: {
      revenueGrowthYoY: metric(-11),
      grossProfitGrowthYoY: metric(-5),
      operatingIncomeGrowthYoY: metric(-5),
      netIncomeGrowthYoY: metric(-5),
      epsGrowthYoY: metric(-5),
      freeCashFlowGrowthYoY: metric(-5),
      revenueCAGR: metric(null),
    },
    valuation: {
      peRatio: metric(20),
      forwardPE: metric(null),
      priceToSales: metric(2),
      priceToBook: metric(3),
      evToEbitda: metric(10),
      evToRevenue: metric(2),
      priceToFreeCashFlow: metric(15),
      marketCap: metric(100),
      enterpriseValue: metric(110),
    },
    healthScore: {
      symbol: 'TEST',
      overallScore: 70,
      grade: 'B',
      summary: 'fixture',
      dimensions: {
        profitability: { name: 'profitability', score: 10, maxScore: 20, rationale: '', keyMetrics: [] },
        liquidity: { name: 'liquidity', score: 10, maxScore: 20, rationale: '', keyMetrics: [] },
        leverage: { name: 'leverage', score: 10, maxScore: 20, rationale: '', keyMetrics: [] },
        cashFlow: { name: 'cashFlow', score: 10, maxScore: 20, rationale: '', keyMetrics: [] },
        growth: { name: 'growth', score: 10, maxScore: 20, rationale: '', keyMetrics: [] },
      },
      dataQualityWarnings: [],
      asOfPeriod: '2025-03-31',
      scoredAt: '2026-01-01T00:00:00.000Z',
    },
    source: 'fixture',
    retrievedAt: '2026-01-01T00:00:00.000Z',
    isStale: false,
  };
}

async function makePdf(): Promise<Buffer> {
  const doc = new PDFDocument();
  const chunks: Buffer[] = [];
  doc.on('data', (chunk) => chunks.push(chunk as Buffer));
  const done = new Promise<Buffer>((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });
  doc.text('Reliance Industries Limited Annual Report FY 2025');
  doc.text('Year ended 2025-03-31');
  doc.end();
  return done;
}

beforeAll(() => {
  loadEnv({
    NODE_ENV: 'test',
    PORT: '4000',
    FRONTEND_URL: 'http://localhost:3000',
    LOG_LEVEL: 'error',
    AI_RESEARCH_ENABLED: 'false',
  });
});

afterEach(() => {
  memoryCopilotStore.clear();
  memoryRiskStore.clear();
  memoryDocumentStore.clear();
  clearMemoryDocuments();
  setCopilotTestClient(null);
  setCopilotTestRetriever(null);
  resetAiRateLimitForTests();
  resetEnvCache();
  loadEnv({
    NODE_ENV: 'test',
    PORT: '4000',
    FRONTEND_URL: 'http://localhost:3000',
    LOG_LEVEL: 'error',
    AI_RESEARCH_ENABLED: 'false',
  });
});

describe('Phase 4 copilot sessions', () => {
  it('creates, lists, reopens, and isolates sessions by owner', async () => {
    const created = await request(app)
      .post('/api/v1/copilot/sessions')
      .set('x-test-user-id', 'user-a')
      .send({ symbol: 'RELIANCE', exchange: 'NSE' });
    expect(created.status).toBe(201);
    const sessionId = created.body.data.id as string;

    const listed = await request(app).get('/api/v1/copilot/sessions').set('x-test-user-id', 'user-a');
    expect(listed.body.data.sessions).toHaveLength(1);

    const stolen = await request(app)
      .get(`/api/v1/copilot/sessions/${sessionId}`)
      .set('x-test-user-id', 'user-b');
    expect(stolen.status).toBe(404);

    const reopened = await request(app)
      .get(`/api/v1/copilot/sessions/${sessionId}`)
      .set('x-test-user-id', 'user-a');
    expect(reopened.status).toBe(200);
    expect(Array.isArray(reopened.body.data.messages)).toBe(true);
    expect(Array.isArray(reopened.body.data.evidence)).toBe(true);

    const deleted = await request(app)
      .delete(`/api/v1/copilot/sessions/${sessionId}`)
      .set('x-test-user-id', 'user-a');
    expect(deleted.status).toBe(200);
  });

  it('rejects unauthenticated session persistence', async () => {
    const response = await request(app).post('/api/v1/copilot/sessions').send({ symbol: 'RELIANCE' });
    expect(response.status).toBe(401);
  });

  it('uses prior company context and rejects a mismatched company', async () => {
    const created = await request(app)
      .post('/api/v1/copilot/sessions')
      .set('x-test-user-id', 'user-a')
      .send({ symbol: 'RELIANCE', exchange: 'NSE' });
    const sessionId = created.body.data.id as string;

    const client: AiClient = {
      id: 'test',
      generate: async () => ({
        text: JSON.stringify({
          answer: 'The available profitability evidence is mixed.',
          evidenceIds: ['fin-operatingMargin'],
          limitations: [],
          suggestedFollowUps: ['Which metrics are unavailable?'],
          companySymbol: 'RELIANCE',
        }),
        model: 'test-model',
      }),
    };
    setCopilotTestClient(client);
    setCopilotTestRetriever(async () => ({
      symbol: 'RELIANCE',
      exchange: 'NSE',
      companyName: 'Reliance',
      intent: 'FINANCIALS',
      evidence: [
        {
          id: 'fin-operatingMargin',
          type: 'metric',
          metric: 'operatingMargin',
          value: 12.5,
          unit: 'percent',
          period: '2025-03-31',
          source: 'fixture',
          timestamp: '2026-01-01T00:00:00.000Z',
        },
      ],
      limitations: ['Segment financials are unavailable.'],
      snapshot: {},
    }));

    const followUp = await request(app)
      .post(`/api/v1/copilot/sessions/${sessionId}/messages`)
      .set('x-test-user-id', 'user-a')
      .send({ question: 'Explain the available profitability evidence for this company.' });
    expect(followUp.status).toBe(200);
    expect(followUp.body.data.session.symbol).toBe('RELIANCE');

    const mismatch = await request(app)
      .post(`/api/v1/copilot/sessions/${sessionId}/messages`)
      .set('x-test-user-id', 'user-a')
      .send({
        question: 'Explain the available profitability evidence for this company.',
        symbol: 'TCS',
      });
    expect(mismatch.status).toBe(400);
  });

  it('rejects invented numbers and unknown citations', () => {
    expect(() =>
      validateCopilotModelResponse(
        {
          answer: 'Revenue grew by 99.',
          evidenceIds: ['fin-revenue'],
          limitations: [],
          suggestedFollowUps: [],
          companySymbol: 'RELIANCE',
        },
        [
          {
            id: 'fin-revenue',
            type: 'metric',
            metric: 'revenue',
            value: 10,
            unit: 'INR',
            period: '2025-03-31',
            source: 'fixture',
            timestamp: null,
          },
        ],
        'RELIANCE',
      ),
    ).toThrow(/not present/);

    expect(() =>
      validateCopilotModelResponse(
        {
          answer: 'The evidence is incomplete.',
          evidenceIds: ['missing'],
          limitations: [],
          suggestedFollowUps: [],
          companySymbol: 'RELIANCE',
        },
        [],
        'RELIANCE',
      ),
    ).toThrow(/unknown evidence/);

    expect(() =>
      validateCopilotModelResponse(
        {
          answer: 'Revenue was 10 for the period 2024-03-31.',
          evidenceIds: ['fin-revenue'],
          limitations: [],
          suggestedFollowUps: [],
          companySymbol: 'RELIANCE',
        },
        [
          {
            id: 'fin-revenue',
            type: 'metric',
            metric: 'revenue',
            value: 10,
            unit: 'INR',
            period: '2025-03-31',
            source: 'fixture',
            timestamp: null,
          },
        ],
        'RELIANCE',
      ),
    ).toThrow(/period/);

    expect(() =>
      validateCopilotModelResponse(
        {
          answer: 'Revenue was 10 USD.',
          evidenceIds: ['fin-revenue'],
          limitations: [],
          suggestedFollowUps: [],
          companySymbol: 'RELIANCE',
        },
        [
          {
            id: 'fin-revenue',
            type: 'metric',
            metric: 'revenue',
            value: 10,
            unit: 'INR',
            period: '2025-03-31',
            source: 'fixture',
            timestamp: null,
          },
        ],
        'RELIANCE',
      ),
    ).toThrow(/currency/);
  });

  it('maps Gemini timeout and rate limit through the existing client errors', async () => {
    const created = await request(app)
      .post('/api/v1/copilot/sessions')
      .set('x-test-user-id', 'user-a')
      .send({ symbol: 'RELIANCE', exchange: 'NSE' });
    const sessionId = created.body.data.id as string;
    setCopilotTestRetriever(async () => ({
      symbol: 'RELIANCE',
      exchange: 'NSE',
      companyName: 'Reliance',
      intent: 'GENERAL_RESEARCH',
      evidence: [],
      limitations: ['Revenue is unavailable for the latest annual period.'],
      snapshot: {},
    }));
    setCopilotTestClient({
      id: 'test',
      generate: async () => {
        const { AppError } = await import('../src/utils/appError.js');
        throw new AppError('AI_TIMEOUT', 'The AI provider request timed out.', 504);
      },
    });
    const timeout = await request(app)
      .post(`/api/v1/copilot/sessions/${sessionId}/messages`)
      .set('x-test-user-id', 'user-a')
      .send({ question: 'Explain the latest available financial evidence.' });
    expect(timeout.status).toBe(504);
    expect(timeout.body.error.code).toBe('AI_TIMEOUT');

    setCopilotTestClient({
      id: 'test',
      generate: async () => {
        const { AppError } = await import('../src/utils/appError.js');
        throw new AppError('AI_RATE_LIMITED', 'The AI provider is temporarily rate limited.', 429);
      },
    });
    const limited = await request(app)
      .post(`/api/v1/copilot/sessions/${sessionId}/messages`)
      .set('x-test-user-id', 'user-a')
      .send({ question: 'Explain the latest available financial evidence.' });
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('AI_RATE_LIMITED');
  });

  it('cites missing metrics instead of inventing them', async () => {
    const created = await request(app)
      .post('/api/v1/copilot/sessions')
      .set('x-test-user-id', 'user-a')
      .send({ symbol: 'RELIANCE', exchange: 'NSE' });
    setCopilotTestRetriever(async () => ({
      symbol: 'RELIANCE',
      exchange: 'NSE',
      companyName: 'Reliance',
      intent: 'FINANCIALS',
      evidence: [
        {
          id: 'fin-revenue',
          type: 'metric',
          metric: 'revenue',
          value: null,
          unit: 'INR',
          period: '2025-03-31',
          source: 'fixture',
          timestamp: null,
        },
      ],
      limitations: ['revenue is unavailable for the latest annual period.'],
      snapshot: {},
    }));
    setCopilotTestClient({
      id: 'test',
      generate: async () => ({
        text: JSON.stringify({
          answer: 'Revenue is unavailable for the latest annual period.',
          evidenceIds: ['fin-revenue'],
          limitations: ['revenue is unavailable for the latest annual period.'],
          suggestedFollowUps: [],
          companySymbol: 'RELIANCE',
        }),
        model: 'test-model',
      }),
    });
    const response = await request(app)
      .post(`/api/v1/copilot/sessions/${created.body.data.id}/messages`)
      .set('x-test-user-id', 'user-a')
      .send({ question: 'What was the latest reported revenue figure?' });
    expect(response.status).toBe(200);
    expect(response.body.data.limitations.join(' ')).toMatch(/unavailable/);
  });

  it('reopens a session with prior messages and stored evidence', async () => {
    const created = await request(app)
      .post('/api/v1/copilot/sessions')
      .set('x-test-user-id', 'user-a')
      .send({ symbol: 'RELIANCE', exchange: 'NSE' });
    const sessionId = created.body.data.id as string;
    setCopilotTestRetriever(async () => ({
      symbol: 'RELIANCE',
      exchange: 'NSE',
      companyName: 'Reliance',
      intent: 'FINANCIALS',
      evidence: [
        {
          id: 'fin-operatingMargin',
          type: 'metric',
          metric: 'operatingMargin',
          value: 12.5,
          unit: 'percent',
          period: '2025-03-31',
          source: 'fixture',
          timestamp: '2026-01-01T00:00:00.000Z',
        },
      ],
      limitations: [],
      snapshot: {},
    }));
    setCopilotTestClient({
      id: 'test',
      generate: async () => ({
        text: JSON.stringify({
          answer: 'Operating margin evidence is available for the latest annual period.',
          evidenceIds: ['fin-operatingMargin'],
          limitations: [],
          suggestedFollowUps: [],
          companySymbol: 'RELIANCE',
        }),
        model: 'test-model',
      }),
    });
    const asked = await request(app)
      .post(`/api/v1/copilot/sessions/${sessionId}/messages`)
      .set('x-test-user-id', 'user-a')
      .send({ question: 'Explain the available profitability evidence for this company.' });
    expect(asked.status).toBe(200);

    const reopened = await request(app)
      .get(`/api/v1/copilot/sessions/${sessionId}`)
      .set('x-test-user-id', 'user-a');
    expect(reopened.body.data.messages.length).toBeGreaterThanOrEqual(2);
    expect(reopened.body.data.evidence.some((item: { id: string }) => item.id === 'fin-operatingMargin')).toBe(
      true,
    );
  });
});

describe('Phase 4 documents, quarterly labels, and red flags', () => {
  it('validates PDF uploads and isolates documents by owner', async () => {
    const pdf = await makePdf();
    const uploaded = await request(app)
      .post('/api/v1/copilot/documents')
      .set('x-test-user-id', 'user-a')
      .attach('file', pdf, { filename: 'report.pdf', contentType: 'application/pdf' });
    expect(uploaded.status).toBe(201);
    const documentId = uploaded.body.data.upload.id as string;

    const stolen = await request(app)
      .get(`/api/v1/copilot/documents/${documentId}`)
      .set('x-test-user-id', 'user-b');
    expect(stolen.status).toBe(404);

    const rejected = await request(app)
      .post('/api/v1/copilot/documents')
      .set('x-test-user-id', 'user-a')
      .attach('file', Buffer.from('not-a-pdf'), { filename: 'notes.txt', contentType: 'text/plain' });
    expect(rejected.status).toBe(400);
  });

  it('labels quarterly QoQ and YoY from fixture statements', () => {
    const tables = quarterlyTablesFromAnalysis(analysisFixture());
    expect(tables.rows[0]?.periodEndDate).toBe('2025-03-31');
    expect(tables.segments.availability).toBe('unavailable');
    expect(tables.limitations.some((item) => item.includes('QoQ'))).toBe(true);
    expect(tables.limitations.some((item) => item.includes('YoY'))).toBe(true);
    expect(tables.rows[0]?.previousQuarter).toBe('2024-12-31');
    expect(tables.rows[0]?.yearAgoQuarter).toBe('2024-03-31');
    expect(tables.segments.availability).toBe('unavailable');
  });

  it('classifies commentary separately and keeps source links', async () => {
    const { analyzeNews } = await import('../src/ai/analysis/products.js');
    const result = await analyzeNews('RELIANCE', 'NSE');
    for (const item of result.items) {
      expect(item.sourceUrl === null || typeof item.sourceUrl === 'string').toBe(true);
      if (item.classification === 'commentary') {
        expect(item.treatedAsFact).toBe(false);
      }
    }
    expect(result.limitations.join(' ')).toMatch(/Commentary is not treated as a confirmed corporate event/);
  });

  it('evaluates deterministic red flags and keeps shareholding unavailable', () => {
    const flags = evaluateRedFlags({ analysis: analysisFixture(), announcements: [] }, 'NSE');
    expect(flags.some((flag) => flag.ruleId === 'RED-001' && flag.status === 'active')).toBe(true);
    expect(flags.some((flag) => flag.ruleId === 'RED-003' && flag.status === 'active')).toBe(true);
    expect(flags.find((flag) => flag.ruleId === 'RED-007')?.status).toBe('unavailable');
    expect(flags.find((flag) => flag.ruleId === 'RED-008')?.status).toBe('unavailable');
    expect(flags.some((flag) => flag.ruleId === 'RED-002')).toBe(false);
    expect(flags.find((flag) => flag.ruleId === 'RED-004')?.status).toBe('active');
    expect(flags.find((flag) => flag.ruleId === 'RED-005')?.status).toBe('active');
    expect(flags.some((flag) => flag.ruleId === 'RED-009')).toBe(false);
  });

  it('evaluates remaining red-flag rules and skips RED-009 without valuation history', () => {
    const flags = evaluateRedFlags(
      {
        analysis: analysisFixture(),
        announcements: [
          {
            id: 'ann-1',
            title: 'Auditor resignation disclosed',
            category: 'governance',
            publishedAt: '2026-01-15T00:00:00.000Z',
          },
        ],
        valuationHistory: [
          { periodEndDate: '2023-03-31', price: 10, peRatio: 10, priceToBook: 2, evToEbitda: 8, peNotMeaningful: false },
          { periodEndDate: '2024-03-31', price: 11, peRatio: 11, priceToBook: 2.1, evToEbitda: 8.2, peNotMeaningful: false },
          { periodEndDate: '2025-03-31', price: 20, peRatio: 22, priceToBook: 4, evToEbitda: 16, peNotMeaningful: false },
        ],
      },
      'NSE',
    );
    expect(flags.find((flag) => flag.ruleId === 'RED-006')?.status).toBe('active');
    expect(flags.find((flag) => flag.ruleId === 'RED-009')?.status).toBe('active');
    expect(flags.find((flag) => flag.ruleId === 'RED-009')?.explanation).toMatch(/not treated as financial distress/);
    expect(flags.find((flag) => flag.ruleId === 'RED-010')?.status).toBe('active');
    expect(flags.every((flag) => flag.ruleVersion === '1.1.0')).toBe(true);
  });

  it('does not flag missing metrics, zeros, or negatives as distress by default', () => {
    const analysis = analysisFixture();
    analysis.annualHistory = analysis.annualHistory.map((row) => ({
      ...row,
      income: { ...row.income, totalRevenue: null, operatingIncome: null },
      cashFlow: { ...row.cashFlow, operatingCashFlow: null },
    }));
    const flags = evaluateRedFlags({ analysis, announcements: [] }, 'NSE');
    expect(flags.some((flag) => flag.ruleId === 'RED-001')).toBe(false);
    expect(flags.some((flag) => flag.ruleId === 'RED-003')).toBe(false);
  });

  it('deduplicates active flags and resolves them when later data no longer matches', async () => {
    const { riskRepository } = await import('../src/risk/repository.js');
    const first = evaluateRedFlags({ analysis: analysisFixture(), announcements: [] }, 'NSE');
    const saved = await riskRepository.persistEvaluation(first);
    const again = await riskRepository.persistEvaluation(first);
    expect(again.filter((flag) => flag.ruleId === 'RED-001')).toHaveLength(1);
    expect(again.find((flag) => flag.ruleId === 'RED-001')?.id).toBe(
      saved.find((flag) => flag.ruleId === 'RED-001')?.id,
    );

    const recovered = analysisFixture();
    recovered.annualHistory = recovered.annualHistory.map((row, index) => ({
      ...row,
      income: { ...row.income, totalRevenue: 120 - index * 10 },
    }));
    recovered.latestAnnual = recovered.annualHistory[0]!;
    await riskRepository.persistEvaluation(
      evaluateRedFlags({ analysis: recovered, announcements: [] }, 'NSE'),
    );
    const active = await riskRepository.listCompany('TEST', 'NSE');
    expect(active.some((flag) => flag.ruleId === 'RED-001' && flag.status === 'active')).toBe(false);
    const history = await riskRepository.listCompany('TEST', 'NSE', true);
    expect(history.some((flag) => flag.ruleId === 'RED-001' && flag.status === 'resolved')).toBe(true);
  });
});
