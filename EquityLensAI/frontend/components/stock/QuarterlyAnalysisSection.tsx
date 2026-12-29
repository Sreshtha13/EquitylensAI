'use client';

import type { FinancialAnalysis } from '@/types';

function change(current: number | null, previous: number | null): string {
  if (current === null || previous === null || previous === 0) return 'unavailable';
  return `${(((current - previous) / Math.abs(previous)) * 100).toFixed(1)}%`;
}

export function QuarterlyAnalysisSection({ analysis }: { analysis: FinancialAnalysis }) {
  const rows = analysis.quarterlyHistory.slice(0, 6);
  if (rows.length === 0) {
    return (
      <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 text-sm text-slate-400">
        Quarterly statements are unavailable.
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
      <h2 className="text-lg font-semibold text-white">Quarterly QoQ / YoY analysis</h2>
      <p className="mt-1 text-xs text-slate-400">
        QoQ uses the immediately preceding available quarter. YoY uses the quarter four observations earlier
        when present. Segment performance stays unavailable.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full text-left text-xs text-slate-300">
          <thead className="text-slate-500">
            <tr>
              <th className="py-2 pr-4">Quarter</th>
              <th className="py-2 pr-4">Revenue</th>
              <th className="py-2 pr-4">QoQ</th>
              <th className="py-2 pr-4">YoY</th>
              <th className="py-2 pr-4">Net income</th>
              <th className="py-2 pr-4">QoQ</th>
              <th className="py-2">YoY</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((quarter, index) => {
              const previous = analysis.quarterlyHistory[index + 1];
              const yearAgo = analysis.quarterlyHistory[index + 4];
              return (
                <tr key={quarter.periodEndDate} className="border-t border-white/5">
                  <td className="py-2 pr-4">{quarter.periodEndDate}</td>
                  <td className="py-2 pr-4">{quarter.income.totalRevenue ?? 'unavailable'}</td>
                  <td className="py-2 pr-4">{change(quarter.income.totalRevenue, previous?.income.totalRevenue ?? null)}</td>
                  <td className="py-2 pr-4">{change(quarter.income.totalRevenue, yearAgo?.income.totalRevenue ?? null)}</td>
                  <td className="py-2 pr-4">{quarter.income.netIncome ?? 'unavailable'}</td>
                  <td className="py-2 pr-4">{change(quarter.income.netIncome, previous?.income.netIncome ?? null)}</td>
                  <td className="py-2">{change(quarter.income.netIncome, yearAgo?.income.netIncome ?? null)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
