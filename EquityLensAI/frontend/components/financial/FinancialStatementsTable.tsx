'use client';

import { useEffect, useState } from 'react';
import type { FinancialAnalysis } from '@/types';

type StatementType = 'income' | 'balanceSheet' | 'cashFlow';
type PeriodType = 'annual' | 'quarterly';

type FinancialStatementsTableProps = {
  analysis: FinancialAnalysis;
  preferredPeriod?: 'annual' | 'quarterly' | 'ttm' | undefined;
};

function formatAmount(val: number | null | undefined, currency: string): string {
  if (val === null || val === undefined) return '—';
  if (currency === 'INR') {
    const inCr = val / 10_000_000;
    return `₹${inCr.toLocaleString(undefined, { maximumFractionDigits: 2 })} Cr`;
  }

  const prefix = currency === 'USD' ? '$' : `${currency} `;
  if (Math.abs(val) >= 1e9) {
    return `${prefix}${(val / 1e9).toFixed(2)}B`;
  }
  if (Math.abs(val) >= 1e6) {
    return `${prefix}${(val / 1e6).toFixed(2)}M`;
  }
  return `${prefix}${val.toLocaleString()}`;
}

export function FinancialStatementsTable({
  analysis,
  preferredPeriod,
}: FinancialStatementsTableProps) {
  const [statementType, setStatementType] = useState<StatementType>('income');
  const [periodType, setPeriodType] = useState<PeriodType>(
    preferredPeriod === 'quarterly' ? 'quarterly' : 'annual',
  );

  useEffect(() => {
    if (preferredPeriod === 'quarterly' && analysis.quarterlyHistory.length > 0) {
      setPeriodType('quarterly');
    } else if (preferredPeriod === 'annual' || preferredPeriod === 'ttm') {
      setPeriodType('annual');
    }
  }, [preferredPeriod, analysis.quarterlyHistory.length]);

  const { currency, ttm, annualHistory, quarterlyHistory, source } = analysis;

  // Keep TTM and quarterly periods separate so reporting periods are never blended.
  const periods = [
    ...(periodType === 'annual' && ttm
      ? [{ label: 'TTM', period: ttm.periodEndDate, statements: ttm }]
      : []),
    ...(periodType === 'annual' ? annualHistory : quarterlyHistory).map((h) => ({
      label: periodType === 'quarterly' ? h.periodEndDate.slice(0, 7) : h.periodEndDate.slice(0, 4),
      period: h.periodEndDate,
      statements: h,
    })),
  ];

  // Define rows per statement type
  type StatementRow = {
    label: string;
    key: string;
    bold?: boolean | undefined;
    isEps?: boolean | undefined;
  };

  const incomeRows: StatementRow[] = [
    { label: 'Total Revenue', key: 'totalRevenue', bold: true },
    { label: 'Cost of Revenue', key: 'costOfRevenue' },
    { label: 'Gross Profit', key: 'grossProfit', bold: true },
    { label: 'Operating Expenses', key: 'totalOperatingExpenses' },
    { label: 'Research & Development', key: 'researchAndDevelopment' },
    { label: 'Selling, General & Administrative', key: 'sellingGeneralAdministrative' },
    { label: 'Operating Income (EBIT)', key: 'operatingIncome', bold: true },
    { label: 'EBITDA', key: 'ebitda' },
    { label: 'Interest Expense', key: 'interestExpense' },
    { label: 'Income Tax Expense', key: 'incomeTaxExpense' },
    { label: 'Net Income', key: 'netIncome', bold: true },
    { label: 'Diluted EPS', key: 'dilutedEPS', isEps: true },
  ];

  const balanceRows: StatementRow[] = [
    { label: 'Cash & Short-term Equivalents', key: 'cash' },
    { label: 'Total Current Assets', key: 'totalCurrentAssets', bold: true },
    { label: 'Inventory', key: 'inventory' },
    { label: 'Total Assets', key: 'totalAssets', bold: true },
    { label: 'Short-term Debt', key: 'shortTermDebt' },
    { label: 'Total Current Liabilities', key: 'totalCurrentLiabilities', bold: true },
    { label: 'Long-term Debt', key: 'longTermDebt' },
    { label: 'Total Liabilities', key: 'totalLiabilities', bold: true },
    { label: 'Retained Earnings', key: 'retainedEarnings' },
    { label: 'Stockholders Equity', key: 'totalStockholderEquity', bold: true },
  ];

  const cashFlowRows: StatementRow[] = [
    { label: 'Net Income', key: 'netIncome' },
    { label: 'Depreciation & Amortization', key: 'deprecationAndAmortization' },
    { label: 'Working Capital Changes', key: 'changesInWorkingCapital' },
    { label: 'Operating Cash Flow', key: 'operatingCashFlow', bold: true },
    { label: 'Capital Expenditures (CapEx)', key: 'capitalExpenditures' },
    { label: 'Investing Cash Flow', key: 'investingCashFlow' },
    { label: 'Dividends Paid', key: 'dividendsPaid' },
    { label: 'Financing Cash Flow', key: 'financingCashFlow' },
    { label: 'Free Cash Flow', key: 'freeCashFlow', bold: true },
  ];

  const currentRows =
    statementType === 'income'
      ? incomeRows
      : statementType === 'balanceSheet'
        ? balanceRows
        : cashFlowRows;

  return (
    <div className="w-full rounded-3xl border border-white/10 bg-slate-900/60 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h3 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Financial Statements
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Provider-reported figures • Currency:{' '}
            <span className="font-semibold text-white">{currency}</span> • Source: {source}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div
            aria-label="Reporting period"
            className="flex rounded-2xl border border-white/10 bg-slate-950/60 p-1"
          >
            {(['annual', 'quarterly'] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setPeriodType(period)}
                aria-pressed={periodType === period}
                disabled={period === 'quarterly' && quarterlyHistory.length === 0}
                className={`rounded-xl px-3 py-2 text-xs font-semibold capitalize transition ${
                  periodType === period
                    ? 'bg-indigo-500 text-white'
                    : 'text-slate-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-40'
                }`}
              >
                {period}
              </button>
            ))}
          </div>

          <div
            aria-label="Statement type"
            className="flex rounded-2xl border border-white/10 bg-slate-950/60 p-1"
          >
            <button
              type="button"
              onClick={() => setStatementType('income')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                statementType === 'income'
                  ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/25'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Income Statement
            </button>
            <button
              type="button"
              onClick={() => setStatementType('balanceSheet')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                statementType === 'balanceSheet'
                  ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/25'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Balance Sheet
            </button>
            <button
              type="button"
              onClick={() => setStatementType('cashFlow')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                statementType === 'cashFlow'
                  ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/25'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Cash Flow
            </button>
          </div>
        </div>
      </div>

      <p className="mt-4 text-[11px] text-amber-300/80">
        {periodType === 'quarterly' ? 'Quarterly' : 'Annual'} reports are shown as supplied by{' '}
        {source}. The current provider does not identify consolidated versus standalone scope, so
        the scope cannot be independently verified.
      </p>

      {/* Table */}
      <div className="mt-6 overflow-x-auto">
        {periods.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            {periodType === 'quarterly'
              ? 'Quarterly statements are unavailable from the current provider for this company.'
              : 'Annual statements are unavailable from the current provider for this company.'}
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-6 font-semibold">Line Item</th>
                {periods.map((p, idx) => (
                  <th key={idx} className="px-4 py-3 text-right font-semibold">
                    <div>{p.label}</div>
                    <div className="text-[10px] text-slate-500 font-normal">{p.period}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {currentRows.map((row) => (
                <tr
                  key={row.key}
                  className={`transition hover:bg-slate-800/40 ${
                    row.bold ? 'font-semibold text-white' : 'text-slate-300'
                  }`}
                >
                  <td className="py-3 pr-6 text-xs sm:text-sm">{row.label}</td>
                  {periods.map((p, idx) => {
                    const targetObj =
                      statementType === 'income'
                        ? p.statements.income
                        : statementType === 'balanceSheet'
                          ? p.statements.balanceSheet
                          : p.statements.cashFlow;

                    const rawVal = (targetObj as Record<string, unknown>)?.[row.key] as
                      number | null | undefined;
                    const displayVal = row.isEps
                      ? rawVal !== null && rawVal !== undefined
                        ? `${currency === 'INR' ? '₹' : currency === 'USD' ? '$' : `${currency} `}${rawVal.toFixed(2)}`
                        : '—'
                      : formatAmount(rawVal, currency);

                    return (
                      <td key={idx} className="px-4 py-3 text-right font-mono text-xs sm:text-sm">
                        {displayVal}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
