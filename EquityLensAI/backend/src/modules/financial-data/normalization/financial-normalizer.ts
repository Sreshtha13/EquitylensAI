import type { RawFinancialData } from '../../../financial/types.js';
import type { IncomeStatement } from '@equitylensai/shared';

export function normalizeIncomeStatements(
  raw: RawFinancialData,
): {
  annual: IncomeStatement[];
  quarterly: IncomeStatement[];
} {
  return {
    annual: raw.incomeStatements ?? [],
    quarterly: raw.quarterlyIncomeStatements ?? [],
  };
}

export function normalizeCurrencyCode(code: string | undefined, defaultCode = 'INR'): string {
  const c = (code ?? defaultCode).trim().toUpperCase();
  return c.length === 3 ? c : defaultCode;
}