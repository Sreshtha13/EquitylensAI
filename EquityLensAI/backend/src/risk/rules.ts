import crypto from 'node:crypto';
import type {
  FinancialAnalysis,
  FinancialStatements,
  RedFlag,
  ValuationHistoryPoint,
} from '@equitylensai/shared';
import { RED_FLAG_RULE_VERSION } from '../valuation/engineVersion.js';
import { RED_FLAG_THRESHOLDS } from './thresholds.js';

export type RedFlagEvaluationInput = {
  analysis: FinancialAnalysis;
  announcements: Array<{ id: string; title: string; category: string; publishedAt: string }>;
  valuationHistory?: ValuationHistoryPoint[] | null;
};

export type RedFlagRule = {
  id: string;
  evaluate: (input: RedFlagEvaluationInput, exchange: string) => RedFlag[];
};

function pctChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

function statementValue(
  statements: FinancialStatements | undefined,
  getter: (row: FinancialStatements) => number | null,
): number | null {
  return statements ? getter(statements) : null;
}

function makeFlag(
  analysis: FinancialAnalysis,
  exchange: string,
  ruleId: string,
  period: string | null,
  severity: RedFlag['severity'],
  status: RedFlag['status'],
  title: string,
  explanation: string,
  inputs: Record<string, unknown>,
  evidence: Array<Record<string, unknown>>,
): RedFlag {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    symbol: analysis.symbol,
    exchange,
    ruleId,
    ruleVersion: RED_FLAG_RULE_VERSION,
    period,
    severity,
    status,
    title,
    explanation,
    inputs,
    evidence,
    firstDetectedAt: now,
    lastEvaluatedAt: now,
    resolvedAt: status === 'resolved' ? now : null,
  };
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2 : (sorted[mid] ?? null);
}

export const RED_FLAG_RULES: RedFlagRule[] = [
  {
    id: 'RED-001',
    evaluate(input, exchange) {
      const history = input.analysis.annualHistory;
      if (history.length < RED_FLAG_THRESHOLDS.revenueDeclineYears + 1) return [];
      let declines = 0;
      for (let i = 0; i < RED_FLAG_THRESHOLDS.revenueDeclineYears; i += 1) {
        const current = history[i]?.income.totalRevenue ?? null;
        const previous = history[i + 1]?.income.totalRevenue ?? null;
        if (current === null || previous === null || previous === 0) return [];
        if (current < previous) declines += 1;
      }
      if (declines !== RED_FLAG_THRESHOLDS.revenueDeclineYears) return [];
      return [
        makeFlag(
          input.analysis,
          exchange,
          'RED-001',
          history[0]?.periodEndDate ?? null,
          'elevated',
          'active',
          'Consecutive revenue decline',
          'Reported annual revenue declined across consecutive verified periods.',
          { years: RED_FLAG_THRESHOLDS.revenueDeclineYears },
          history.slice(0, 3).map((row) => ({
            period: row.periodEndDate,
            revenue: row.income.totalRevenue,
          })),
        ),
      ];
    },
  },
  {
    id: 'RED-002',
    evaluate(input, exchange) {
      const latest = input.analysis.annualHistory[0] ?? input.analysis.latestAnnual;
      const prior = input.analysis.annualHistory[1];
      const latestMargin =
        latest.income.totalRevenue && latest.income.operatingIncome !== null
          ? (latest.income.operatingIncome / latest.income.totalRevenue) * 100
          : input.analysis.profitability.operatingMargin.value;
      const priorMargin =
        prior?.income.totalRevenue && prior.income.operatingIncome !== null
          ? (prior.income.operatingIncome / prior.income.totalRevenue) * 100
          : null;
      if (latestMargin === null || priorMargin === null) return [];
      const drop = priorMargin - latestMargin;
      if (drop < RED_FLAG_THRESHOLDS.marginDropPp) return [];
      return [
        makeFlag(
          input.analysis,
          exchange,
          'RED-002',
          latest.periodEndDate,
          'watch',
          'active',
          'Operating margin compression',
          'Operating margin declined versus the prior verified annual period.',
          { latestMargin, priorMargin, drop },
          [{ period: latest.periodEndDate, operatingMargin: latestMargin }],
        ),
      ];
    },
  },
  {
    id: 'RED-003',
    evaluate(input, exchange) {
      const latest = input.analysis.annualHistory[0] ?? input.analysis.latestAnnual;
      const ocf = latest.cashFlow.operatingCashFlow;
      if (ocf === null || ocf >= 0) return [];
      return [
        makeFlag(
          input.analysis,
          exchange,
          'RED-003',
          latest.periodEndDate,
          'elevated',
          'active',
          'Negative operating cash flow',
          'Latest verified operating cash flow is negative.',
          { operatingCashFlow: ocf },
          [{ period: latest.periodEndDate, operatingCashFlow: ocf }],
        ),
      ];
    },
  },
  {
    id: 'RED-004',
    evaluate(input, exchange) {
      const latest = input.analysis.annualHistory[0] ?? input.analysis.latestAnnual;
      const prior = input.analysis.annualHistory[1];
      const latestDebt =
        latest.balanceSheet.shortTermDebt === null && latest.balanceSheet.longTermDebt === null
          ? null
          : (latest.balanceSheet.shortTermDebt ?? 0) + (latest.balanceSheet.longTermDebt ?? 0);
      const priorDebt =
        prior &&
        !(prior.balanceSheet.shortTermDebt === null && prior.balanceSheet.longTermDebt === null)
          ? (prior.balanceSheet.shortTermDebt ?? 0) + (prior.balanceSheet.longTermDebt ?? 0)
          : null;
      const leverageChange = pctChange(latestDebt, priorDebt);
      if (leverageChange === null || leverageChange < RED_FLAG_THRESHOLDS.leverageIncrease) return [];
      return [
        makeFlag(
          input.analysis,
          exchange,
          'RED-004',
          latest.periodEndDate,
          'watch',
          'active',
          'Rising reported debt',
          'Total reported debt increased versus the prior verified annual period.',
          { latestDebt, priorDebt, leverageChange },
          [{ period: latest.periodEndDate, totalDebt: latestDebt }],
        ),
      ];
    },
  },
  {
    id: 'RED-005',
    evaluate(input, exchange) {
      const latest = input.analysis.annualHistory[0] ?? input.analysis.latestAnnual;
      const prior = input.analysis.annualHistory[1];
      const recChange = pctChange(
        statementValue(latest, (row) => row.balanceSheet.netReceivables),
        statementValue(prior, (row) => row.balanceSheet.netReceivables),
      );
      const revChange = pctChange(latest.income.totalRevenue, prior?.income.totalRevenue ?? null);
      if (
        recChange === null ||
        revChange === null ||
        recChange - revChange < RED_FLAG_THRESHOLDS.receivablesVsRevenueGap
      ) {
        return [];
      }
      return [
        makeFlag(
          input.analysis,
          exchange,
          'RED-005',
          latest.periodEndDate,
          'watch',
          'active',
          'Receivables outpacing revenue',
          'Net receivables grew faster than revenue across verified annual periods.',
          { recChange, revChange },
          [{ period: latest.periodEndDate, receivables: latest.balanceSheet.netReceivables }],
        ),
      ];
    },
  },
  {
    id: 'RED-006',
    evaluate(input, exchange) {
      const latest = input.analysis.annualHistory[0] ?? input.analysis.latestAnnual;
      const prior = input.analysis.annualHistory[1];
      const invChange = pctChange(
        statementValue(latest, (row) => row.balanceSheet.inventory),
        statementValue(prior, (row) => row.balanceSheet.inventory),
      );
      const revChange = pctChange(latest.income.totalRevenue, prior?.income.totalRevenue ?? null);
      if (
        invChange === null ||
        revChange === null ||
        invChange - revChange < RED_FLAG_THRESHOLDS.inventoryVsRevenueGap
      ) {
        return [];
      }
      return [
        makeFlag(
          input.analysis,
          exchange,
          'RED-006',
          latest.periodEndDate,
          'watch',
          'active',
          'Inventory buildup versus revenue',
          'Inventory grew faster than revenue across verified annual periods.',
          { invChange, revChange },
          [{ period: latest.periodEndDate, inventory: latest.balanceSheet.inventory }],
        ),
      ];
    },
  },
  {
    id: 'RED-007',
    evaluate(input, exchange) {
      const period = (input.analysis.annualHistory[0] ?? input.analysis.latestAnnual).periodEndDate;
      return [
        makeFlag(
          input.analysis,
          exchange,
          'RED-007',
          period,
          'unavailable',
          'unavailable',
          'Promoter shareholding change unavailable',
          'Structured shareholding percentages require a licensed feed and are not inferred from filing titles or PDFs.',
          { availability: 'unavailable' },
          [],
        ),
      ];
    },
  },
  {
    id: 'RED-008',
    evaluate(input, exchange) {
      const period = (input.analysis.annualHistory[0] ?? input.analysis.latestAnnual).periodEndDate;
      return [
        makeFlag(
          input.analysis,
          exchange,
          'RED-008',
          period,
          'unavailable',
          'unavailable',
          'Promoter pledge unavailable',
          'Promoter pledge percentages require a licensed feed and are not inferred from filing titles or PDFs.',
          { availability: 'unavailable' },
          [],
        ),
      ];
    },
  },
  {
    id: 'RED-009',
    evaluate(input, exchange) {
      const points = (input.valuationHistory ?? []).filter(
        (point) => point.peRatio !== null || point.priceToBook !== null || point.evToEbitda !== null,
      );
      if (points.length < RED_FLAG_THRESHOLDS.minValuationHistoryPoints) return [];
      const latest = points[points.length - 1]!;
      const prior = points.slice(0, -1);
      const checks: Array<{ metric: string; current: number | null; history: number[] }> = [
        {
          metric: 'peRatio',
          current: latest.peRatio,
          history: prior.map((point) => point.peRatio).filter((value): value is number => value !== null),
        },
        {
          metric: 'priceToBook',
          current: latest.priceToBook,
          history: prior
            .map((point) => point.priceToBook)
            .filter((value): value is number => value !== null),
        },
        {
          metric: 'evToEbitda',
          current: latest.evToEbitda,
          history: prior
            .map((point) => point.evToEbitda)
            .filter((value): value is number => value !== null),
        },
      ];
      const deviations = checks
        .map((check) => {
          const historical = median(check.history);
          if (check.current === null || historical === null || historical === 0) return null;
          return {
            metric: check.metric,
            current: check.current,
            historicalMedian: historical,
            deviation: Math.abs(check.current - historical) / Math.abs(historical),
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item));
      const material = deviations.filter(
        (item) => item.deviation >= RED_FLAG_THRESHOLDS.valuationDeviation,
      );
      if (material.length === 0) return [];
      return [
        makeFlag(
          input.analysis,
          exchange,
          'RED-009',
          latest.periodEndDate,
          'watch',
          'active',
          'Historical valuation deviation',
          'Current multiples deviate from compatible historical valuation periods. A high or low multiple alone is not treated as financial distress.',
          { deviations: material, threshold: RED_FLAG_THRESHOLDS.valuationDeviation },
          material.map((item) => ({
            period: latest.periodEndDate,
            metric: item.metric,
            current: item.current,
            historicalMedian: item.historicalMedian,
          })),
        ),
      ];
    },
  },
  {
    id: 'RED-010',
    evaluate(input, exchange) {
      const material = input.announcements.filter((item) =>
        /(auditor resignation|default|insolvency|fraud|regulatory action|delisting|qualified opinion|litigation)/i.test(
          `${item.category} ${item.title}`,
        ),
      );
      if (material.length === 0) return [];
      const period =
        material[0]?.publishedAt.slice(0, 10) ??
        (input.analysis.annualHistory[0] ?? input.analysis.latestAnnual).periodEndDate;
      return [
        makeFlag(
          input.analysis,
          exchange,
          'RED-010',
          period,
          'critical',
          'active',
          'Material verified announcement',
          'A verified announcement category or title matched a material-event pattern. Unverified news is excluded.',
          { count: material.length },
          material.slice(0, 5).map((item) => ({
            id: item.id,
            title: item.title,
            category: item.category,
            publishedAt: item.publishedAt,
          })),
        ),
      ];
    },
  },
];

export class RedFlagRuleRegistry {
  constructor(private readonly rules: RedFlagRule[] = RED_FLAG_RULES) {}

  list(): RedFlagRule[] {
    return this.rules;
  }

  get(ruleId: string): RedFlagRule | undefined {
    return this.rules.find((rule) => rule.id === ruleId);
  }
}
