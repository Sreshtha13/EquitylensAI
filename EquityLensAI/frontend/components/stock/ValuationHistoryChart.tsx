'use client';

import { useEffect, useState } from 'react';
import { getValuationHistory } from '@/services/api/financial';
import type { ValuationHistoryResponse } from '@/types';
import { MissingDataMessage } from '@/components/common/MissingDataMessage';
import { SourcePeriodChip } from '@/components/common/SourcePeriodChip';

export function ValuationHistoryChart({ symbol, exchange }: { symbol: string; exchange: string }) {
  const [data, setData] = useState<ValuationHistoryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [metric, setMetric] = useState<'peRatio' | 'priceToBook' | 'evToEbitda'>('peRatio');

  useEffect(() => {
    let cancelled = false;
    getValuationHistory(symbol, exchange)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Valuation history unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [symbol, exchange]);

  if (error) {
    return <MissingDataMessage title="Valuation history unavailable" detail={error} />;
  }
  if (!data) {
    return <div className="h-48 animate-pulse rounded-3xl border border-white/10 bg-slate-900/60" />;
  }

  const points = data.points;
  const values = points.map((p) => p[metric]).filter((v): v is number => v !== null);
  const max = values.length ? Math.max(...values.map((v) => Math.abs(v))) : 0;

  return (
    <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white">Historical Valuation</h3>
          <p className="mt-1 text-xs text-slate-400">
            Multiples use the closing price on or before each annual period end. When a
            statement omits shares outstanding, current profile shares are used and
            historical share counts are not restated.
          </p>
        </div>
        <div className="flex gap-2">
          {(
            [
              ['peRatio', 'P/E'],
              ['priceToBook', 'P/B'],
              ['evToEbitda', 'EV/EBITDA'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                metric === key ? 'bg-sky-500 text-white' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4">
        <SourcePeriodChip source={data.source} retrievedAt={data.retrievedAt} stale={data.isStale} />
      </div>
      {values.length === 0 ? (
        <p className="mt-6 text-xs text-slate-500">No historical valuation points could be calculated.</p>
      ) : (
        <div className="mt-6 flex h-36 items-end gap-2">
          {points.map((point) => {
            const value = point[metric];
            const heightPx = value === null || max === 0 ? 4 : Math.max(8, (Math.abs(value) / max) * 112);
            return (
              <div key={point.periodEndDate} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <div
                  className="w-full rounded-t bg-indigo-400"
                  style={{ height: `${heightPx}px` }}
                  title={
                    value === null
                      ? `${point.periodEndDate}: unavailable`
                      : `${point.periodEndDate}: ${value.toFixed(2)}x${
                          metric === 'peRatio' && point.peNotMeaningful ? ' (N/M)' : ''
                        }`
                  }
                />
                <span className="text-[9px] text-slate-500">{point.periodEndDate.slice(0, 4)}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
