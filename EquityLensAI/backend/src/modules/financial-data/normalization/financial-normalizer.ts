import type { RawFinancialData } from '../../../financial/types.js';
import type {
  BalanceSheet,
  CashFlowStatement,
  IncomeStatement,
} from '@equitylensai/shared';

function normalizePeriodEnd(value: string | undefined): string | null {
  if (!value) return null;
  const date = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

function sortByPeriodDesc<T extends { periodEndDate: string }>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) => new Date(b.periodEndDate).getTime() - new Date(a.periodEndDate).getTime(),
  );
}

export function normalizeIncomeStatements(raw: RawFinancialData): {
  annual: IncomeStatement[];
  quarterly: IncomeStatement[];
} {
  const annual = (raw.incomeStatements ?? [])
    .map((row) => {
      const periodEndDate = normalizePeriodEnd(row.periodEndDate);
      return periodEndDate ? { ...row, periodEndDate, currency: normalizeCurrencyCode(row.currency) } : null;
    })
    .filter((row): row is IncomeStatement => row !== null);
  const quarterly = (raw.quarterlyIncomeStatements ?? [])
    .map((row) => {
      const periodEndDate = normalizePeriodEnd(row.periodEndDate);
      return periodEndDate ? { ...row, periodEndDate, currency: normalizeCurrencyCode(row.currency) } : null;
    })
    .filter((row): row is IncomeStatement => row !== null);

  return {
    annual: sortByPeriodDesc(annual),
    quarterly: sortByPeriodDesc(quarterly),
  };
}

export function normalizeBalanceSheets(raw: RawFinancialData): {
  annual: BalanceSheet[];
  quarterly: BalanceSheet[];
} {
  const mapRows = (rows: BalanceSheet[] | undefined) =>
    sortByPeriodDesc(
      (rows ?? [])
        .map((row) => {
          const periodEndDate = normalizePeriodEnd(row.periodEndDate);
          return periodEndDate
            ? { ...row, periodEndDate, currency: normalizeCurrencyCode(row.currency) }
            : null;
        })
        .filter((row): row is BalanceSheet => row !== null),
    );

  return {
    annual: mapRows(raw.balanceSheets),
    quarterly: mapRows(raw.quarterlyBalanceSheets),
  };
}

export function normalizeCashFlowStatements(raw: RawFinancialData): {
  annual: CashFlowStatement[];
  quarterly: CashFlowStatement[];
} {
  const mapRows = (rows: CashFlowStatement[] | undefined) =>
    sortByPeriodDesc(
      (rows ?? [])
        .map((row) => {
          const periodEndDate = normalizePeriodEnd(row.periodEndDate);
          return periodEndDate
            ? { ...row, periodEndDate, currency: normalizeCurrencyCode(row.currency) }
            : null;
        })
        .filter((row): row is CashFlowStatement => row !== null),
    );

  return {
    annual: mapRows(raw.cashFlowStatements),
    quarterly: mapRows(raw.quarterlyCashFlowStatements),
  };
}

export function normalizeCurrencyCode(code: string | undefined, defaultCode = 'INR'): string {
  const c = (code ?? defaultCode).trim().toUpperCase();
  return c.length === 3 ? c : defaultCode;
}

export function normalizeRawFinancialData(raw: RawFinancialData): RawFinancialData {
  const income = normalizeIncomeStatements(raw);
  const balance = normalizeBalanceSheets(raw);
  const cash = normalizeCashFlowStatements(raw);
  return {
    ...raw,
    currency: normalizeCurrencyCode(raw.currency),
    incomeStatements: income.annual,
    quarterlyIncomeStatements: income.quarterly,
    balanceSheets: balance.annual,
    quarterlyBalanceSheets: balance.quarterly,
    cashFlowStatements: cash.annual,
    quarterlyCashFlowStatements: cash.quarterly,
  };
}
