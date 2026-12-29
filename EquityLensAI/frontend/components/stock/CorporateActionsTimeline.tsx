'use client';

import { useEffect, useState } from 'react';
import { getStockCorporateActions } from '@/services/api/stocks';
import type { CorporateActionsResearchResponse } from '@/types';
import { MissingDataMessage } from '@/components/common/MissingDataMessage';

export function CorporateActionsTimeline({ symbol, exchange }: { symbol: string; exchange: string }) {
  const [data, setData] = useState<CorporateActionsResearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getStockCorporateActions(symbol, exchange)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Corporate actions unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [symbol, exchange]);

  if (error) return <MissingDataMessage title="Corporate actions unavailable" detail={error} />;
  if (!data) return <div className="h-48 animate-pulse rounded-3xl border border-white/10 bg-slate-900/60" />;
  if (data.items.length === 0) {
    return (
      <MissingDataMessage
        title="No corporate actions found"
        detail="No dividend, split, bonus, or rights records are currently available for this company."
      />
    );
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
      <h3 className="text-lg font-bold text-white">Corporate Actions</h3>
      <p className="mt-1 text-xs text-slate-400">
        Source: {data.source === 'corporate_actions' ? 'structured action ledger' : 'exchange announcements'}
      </p>
      <ol className="mt-5 space-y-3">
        {data.items.map((item) => (
          <li key={item.id} className="rounded-2xl border border-white/5 bg-slate-950/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold capitalize text-white">
                {item.actionType.replace('_', ' ')}
              </span>
              <span className="text-[11px] text-slate-500">
                {item.exDate || item.announcementDate || 'Date unavailable'}
              </span>
            </div>
            {item.title && <p className="mt-1 text-xs text-slate-300">{item.title}</p>}
            <div className="mt-2 text-[11px] text-slate-500">
              {item.amountPerShare !== null && (
                <span>
                  Amount: {item.currency ?? ''} {item.amountPerShare}
                </span>
              )}
              {item.ratioNumerator !== null && item.ratioDenominator !== null && (
                <span>
                  Ratio: {item.ratioNumerator}:{item.ratioDenominator}
                </span>
              )}
            </div>
            {item.sourceUrl && (
              <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-sky-400">
                Open filing
              </a>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
