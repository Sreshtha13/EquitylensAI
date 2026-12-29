'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { evaluateRisk, getRiskSummary } from '@/services/api/phase4';
import type { RedFlagSummary } from '@equitylensai/shared';

function RiskContent() {
  const params = useSearchParams();
  const symbol = (params.get('symbol') ?? 'RELIANCE').toUpperCase();
  const exchange = (params.get('exchange') ?? 'NSE').toUpperCase();
  const [summary, setSummary] = useState<RedFlagSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getRiskSummary(`${exchange}:${symbol}`)
      .then(setSummary)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Risk data unavailable'));
  }, [symbol, exchange]);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Financial Red Flags</h1>
          <p className="mt-1 text-sm text-slate-400">
            Deterministic rules for {symbol} on {exchange}. Shareholding and pledge remain unavailable
            without a licensed feed.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            void evaluateRisk(`${exchange}:${symbol}`).then(() =>
              getRiskSummary(`${exchange}:${symbol}`).then(setSummary),
            )
          }
          className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-white"
        >
          Re-evaluate
        </button>
      </div>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      <div className="grid gap-3">
        {(summary?.flags ?? []).map((flag) => (
          <article key={flag.id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">
                {flag.ruleId} · {flag.title}
              </h2>
              <span className="text-xs uppercase text-slate-400">
                {flag.status} · {flag.severity}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-300">{flag.explanation}</p>
            <p className="mt-2 text-xs text-slate-500">
              Period: {flag.period ?? 'unavailable'} · Rule version {flag.ruleVersion}
            </p>
          </article>
        ))}
      </div>
    </main>
  );
}

export default function RiskPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-400">Loading risk flags…</div>}>
      <RiskContent />
    </Suspense>
  );
}
