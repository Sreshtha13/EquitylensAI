'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { evaluateRisk, getRiskSummary } from '@/services/api/phase4';
import type { RedFlagSummary } from '@equitylensai/shared';

export function CompanyRiskSection({ symbol, exchange }: { symbol: string; exchange: string }) {
  const [summary, setSummary] = useState<RedFlagSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getRiskSummary(`${exchange}:${symbol}`)
      .then(setSummary)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Risk data unavailable'));
  }, [symbol, exchange]);

  return (
    <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">Financial red flags</h2>
        <button
          type="button"
          onClick={() =>
            void evaluateRisk(`${exchange}:${symbol}`).then(() =>
              getRiskSummary(`${exchange}:${symbol}`).then(setSummary),
            )
          }
          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-200"
        >
          Re-evaluate
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Deterministic rules only. Shareholding and pledge stay unavailable without a licensed feed.
      </p>
      {error && <p className="mt-3 text-xs text-rose-300">{error}</p>}
      <p className="mt-3 text-sm text-slate-300">
        Active: {summary?.activeCount ?? 'unavailable'} · Unavailable rules:{' '}
        {summary?.unavailableCount ?? 'unavailable'}
      </p>
      <ul className="mt-4 space-y-3">
        {(summary?.flags ?? []).map((flag) => (
          <li key={flag.id} className="rounded-xl border border-white/10 p-3 text-sm text-slate-300">
            <p className="font-semibold text-white">
              {flag.ruleId} · {flag.title}
            </p>
            <p className="mt-1 text-xs uppercase text-slate-500">
              {flag.status} · {flag.severity}
            </p>
            <p className="mt-2">{flag.explanation}</p>
          </li>
        ))}
      </ul>
      <Link href={`/risk?symbol=${symbol}&exchange=${exchange}`} className="mt-4 inline-block text-xs text-sky-300">
        Open full risk page
      </Link>
    </section>
  );
}
