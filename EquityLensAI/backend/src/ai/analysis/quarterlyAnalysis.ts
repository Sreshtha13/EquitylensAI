import type { FinancialAnalysis } from '@equitylensai/shared';
import { financialService } from '../../financial/financialService.js';
import { GeminiClient } from '../clients/gemini.js';
import { getEnv } from '../../config/index.js';

function change(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

function absolute(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null) return null;
  return current - previous;
}

export async function buildQuarterlyAnalysis(symbol: string, exchange = 'NSE') {
  const analysis = await financialService.getFinancialAnalysis({
    symbol: symbol.trim().toUpperCase(),
    exchange: exchange.trim().toUpperCase(),
    period: 'quarterly',
    annualPeriods: 4,
  });
  return quarterlyTablesFromAnalysis(analysis);
}

export function quarterlyTablesFromAnalysis(analysis: FinancialAnalysis) {
  const rows = analysis.quarterlyHistory.map((quarter, index) => {
    const previous = analysis.quarterlyHistory[index + 1];
    const yearAgo = analysis.quarterlyHistory[index + 4];
    const revenue = quarter.income.totalRevenue;
    const netIncome = quarter.income.netIncome;
    const ebitda = quarter.income.ebitda;
    const eps = quarter.income.dilutedEPS ?? quarter.income.basicEPS;
    const operatingMargin =
      quarter.income.totalRevenue && quarter.income.operatingIncome !== null
        ? quarter.income.operatingIncome / quarter.income.totalRevenue
        : null;
    return {
      periodEndDate: quarter.periodEndDate,
      previousQuarter: previous?.periodEndDate ?? null,
      yearAgoQuarter: yearAgo?.periodEndDate ?? null,
      revenue,
      previousRevenue: previous?.income.totalRevenue ?? null,
      yearAgoRevenue: yearAgo?.income.totalRevenue ?? null,
      netIncome,
      previousNetIncome: previous?.income.netIncome ?? null,
      yearAgoNetIncome: yearAgo?.income.netIncome ?? null,
      ebitda,
      eps,
      operatingMargin,
      operatingCashFlow: quarter.cashFlow.operatingCashFlow,
      debt:
        quarter.balanceSheet.shortTermDebt === null && quarter.balanceSheet.longTermDebt === null
          ? null
          : (quarter.balanceSheet.shortTermDebt ?? 0) + (quarter.balanceSheet.longTermDebt ?? 0),
      qoqRevenue: change(revenue, previous?.income.totalRevenue ?? null),
      yoyRevenue: change(revenue, yearAgo?.income.totalRevenue ?? null),
      qoqRevenueAbsolute: absolute(revenue, previous?.income.totalRevenue ?? null),
      yoyRevenueAbsolute: absolute(revenue, yearAgo?.income.totalRevenue ?? null),
      qoqNetIncome: change(netIncome, previous?.income.netIncome ?? null),
      yoyNetIncome: change(netIncome, yearAgo?.income.netIncome ?? null),
      qoqNetIncomeAbsolute: absolute(netIncome, previous?.income.netIncome ?? null),
      yoyNetIncomeAbsolute: absolute(netIncome, yearAgo?.income.netIncome ?? null),
    };
  });

  return {
    symbol: analysis.symbol,
    currency: analysis.currency,
    source: analysis.source,
    statementScope: analysis.statementScope ?? 'unverified',
    rows,
    segments: {
      availability: 'unavailable' as const,
      disclaimer: 'Segment financials are unavailable and are not estimated.',
    },
    guidance: {
      availability: 'unavailable' as const,
      disclaimer: 'Management guidance is unavailable unless it appears in a verified disclosure.',
    },
    explanation: null as string | null,
    explanationStatus: 'not_requested' as 'not_requested' | 'disabled' | 'generated' | 'unavailable',
    limitations: [
      'QoQ compares with the immediately preceding available quarter.',
      'YoY compares with the quarter four observations earlier when present.',
      'Missing values stay null and are not treated as zero.',
    ],
  };
}

export async function quarterlyProduct(symbol: string, exchange = 'NSE') {
  const tables = await buildQuarterlyAnalysis(symbol, exchange);
  const env = getEnv();
  if (!env.AI_RESEARCH_ENABLED || !env.GEMINI_API_KEY) {
    return {
      ...tables,
      explanationStatus: 'disabled' as const,
      limitations: [
        ...tables.limitations,
        'Gemini explanation is optional and currently disabled.',
      ],
    };
  }

  try {
    const client = new GeminiClient();
    const generated = await client.generate({
      prompt: JSON.stringify({
        tables,
        instruction:
          'Explain only the supplied quarterly figures. Distinguish QoQ and YoY. Do not invent segments, guidance, or missing numbers.',
      }),
      systemInstruction:
        'Use only supplied quarterly tables. No buy or sell language. Missing values stay unavailable.',
      responseJsonSchema: {
        type: 'OBJECT',
        properties: { explanation: { type: 'STRING' } },
        required: ['explanation'],
      },
      maxOutputTokens: env.COPILOT_MAX_OUTPUT_TOKENS,
    });
    const parsed = JSON.parse(generated.text) as { explanation?: string };
    return {
      ...tables,
      explanation: parsed.explanation ?? null,
      explanationStatus: parsed.explanation ? ('generated' as const) : ('unavailable' as const),
    };
  } catch {
    return {
      ...tables,
      explanationStatus: 'unavailable' as const,
      limitations: [
        ...tables.limitations,
        'Gemini explanation could not be generated from the available quarterly tables.',
      ],
    };
  }
}
