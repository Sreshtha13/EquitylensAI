'use client';

import { useEffect, useState } from 'react';
import { getStockShareholding } from '@/services/api/stocks';
import type { ShareholdingResearchResponse } from '@/types';
import { MissingDataMessage } from '@/components/common/MissingDataMessage';

export function ShareholdingSection({ symbol, exchange }: { symbol: string; exchange: string }) {
  const [data, setData] = useState<ShareholdingResearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getStockShareholding(symbol, exchange)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Shareholding unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [symbol, exchange]);

  if (error) return <MissingDataMessage title="Shareholding unavailable" detail={error} />;
  if (!data) return <div className="h-48 animate-pulse rounded-3xl border border-white/10 bg-slate-900/60" />;

  if (data.availability === 'structured' && data.structuredPattern) {
    const rows = [
      ['Promoter', data.structuredPattern.promoterPercent],
      ['FII', data.structuredPattern.fiiPercent],
      ['DII', data.structuredPattern.diiPercent],
      ['Public', data.structuredPattern.publicPercent],
    ] as const;
    return (
      <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
        <h3 className="text-lg font-bold text-white">Shareholding Pattern</h3>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {rows.map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white/5 bg-slate-950/50 p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">{label}</div>
              <div className="mt-1 text-xl font-bold text-white">
                {value === null ? '—' : `${value.toFixed(2)}%`}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
      <h3 className="text-lg font-bold text-white">Shareholding</h3>
      <p className="mt-2 text-xs leading-relaxed text-slate-400">{data.disclaimer}</p>
      {data.relatedAnnouncements.length === 0 ? (
        <p className="mt-4 text-xs text-slate-500">No shareholding filings are available for this company.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {data.relatedAnnouncements.map((item) => (
            <li key={item.id} className="rounded-xl border border-white/5 bg-slate-950/50 p-3 text-xs">
              <div className="font-semibold text-white">{item.title}</div>
              <div className="mt-1 text-slate-500">
                {new Date(item.publishedAt).toLocaleDateString()} · {item.source}
              </div>
              {item.url && (
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sky-400">
                  Open filing
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
