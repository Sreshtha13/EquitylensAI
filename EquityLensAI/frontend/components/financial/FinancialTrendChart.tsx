'use client';

import type { FinancialAnalysis } from '@/types';

type FinancialTrendChartProps = {
  analysis: FinancialAnalysis;
  periodType?: 'annual' | 'quarterly';
};

function seriesValue(
  analysis: FinancialAnalysis,
  periodType: 'annual' | 'quarterly',
  key: 'revenue' | 'netIncome' | 'operatingMargin' | 'debt',
): Array<{ label: string; value: number | null }> {
  const history = periodType === 'quarterly' ? analysis.quarterlyHistory : analysis.annualHistory;
  return [...history]
    .sort((a, b) => a.periodEndDate.localeCompare(b.periodEndDate))
    .map((stmt) => {
      const revenue = stmt.income.totalRevenue;
      const netIncome = stmt.income.netIncome;
      const op = stmt.income.operatingIncome;
      const debt =
        stmt.balanceSheet.shortTermDebt !== null || stmt.balanceSheet.longTermDebt !== null
          ? (stmt.balanceSheet.shortTermDebt ?? 0) + (stmt.balanceSheet.longTermDebt ?? 0)
          : null;
      const value =
        key === 'revenue'
          ? revenue
          : key === 'netIncome'
            ? netIncome
            : key === 'operatingMargin'
              ? revenue && op !== null
                ? (op / revenue) * 100
                : null
              : debt;
      return { label: stmt.periodEndDate.slice(0, 7), value };
    });
}

function MiniBars({
  title,
  points,
  suffix,
}: {
  title: string;
  points: Array<{ label: string; value: number | null }>;
  suffix?: string;
}) {
  const numeric = points.map((p) => p.value).filter((v): v is number => v !== null);
  const max = numeric.length ? Math.max(...numeric.map((v) => Math.abs(v))) : 0;

  return (
    <div className="rounded-2xl border border-white/5 bg-slate-950/50 p-4">
      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">{title}</h4>
      {numeric.length === 0 ? (
        <p className="mt-4 text-xs text-slate-500">No reported values for this trend.</p>
      ) : (
        <div className="mt-4 flex h-28 items-end gap-2">
          {points.map((point) => {
            const heightPx = point.value === null || max === 0 ? 4 : Math.max(6, (Math.abs(point.value) / max) * 88);
            return (
              <div key={point.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <div
                  className={`w-full rounded-t ${point.value !== null && point.value < 0 ? 'bg-rose-400' : 'bg-sky-400'}`}
                  style={{ height: `${heightPx}px` }}
                  title={
                    point.value === null
                      ? `${point.label}: unavailable`
                      : `${point.label}: ${point.value.toFixed(2)}${suffix ?? ''}`
                  }
                />
                <span className="text-[9px] text-slate-500">{point.label.slice(2)}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function FinancialTrendChart({ analysis, periodType = 'annual' }: FinancialTrendChartProps) {
  return (
    <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
      <h3 className="text-lg font-bold text-white">Financial Trends</h3>
      <p className="mt-1 text-xs text-slate-400">
        Reported {periodType} figures only. Missing periods stay blank.
      </p>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <MiniBars title="Revenue" points={seriesValue(analysis, periodType, 'revenue')} />
        <MiniBars title="Net Income" points={seriesValue(analysis, periodType, 'netIncome')} />
        <MiniBars
          title="Operating Margin"
          points={seriesValue(analysis, periodType, 'operatingMargin')}
          suffix="%"
        />
        <MiniBars title="Total Debt" points={seriesValue(analysis, periodType, 'debt')} />
      </div>
    </div>
  );
}
