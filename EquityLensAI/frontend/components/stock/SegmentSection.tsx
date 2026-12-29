'use client';

import { useEffect, useState } from 'react';
import { getSegmentFinancials } from '@/services/api/financial';
import type { SegmentFinancialsResponse } from '@/types';
import { MissingDataMessage } from '@/components/common/MissingDataMessage';

export function SegmentSection({ symbol, exchange }: { symbol: string; exchange: string }) {
  const [data, setData] = useState<SegmentFinancialsResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSegmentFinancials(symbol, exchange)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        if (!cancelled) {
          setData({
            symbol,
            exchange,
            availability: 'unavailable',
            segments: [],
            disclaimer: 'Segment financials could not be loaded.',
            retrievedAt: new Date().toISOString(),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [symbol, exchange]);

  if (!data) return <div className="h-24 animate-pulse rounded-3xl border border-white/10 bg-slate-900/60" />;
  if (data.availability !== 'available' || data.segments.length === 0) {
    return <MissingDataMessage title="Business segments unavailable" detail={data.disclaimer} />;
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
      <h3 className="text-lg font-bold text-white">Business Segments</h3>
      <ul className="mt-4 space-y-2 text-sm text-slate-300">
        {data.segments.map((segment) => (
          <li key={segment.name}>
            {segment.name}: {segment.revenue ?? '—'}
          </li>
        ))}
      </ul>
    </div>
  );
}
