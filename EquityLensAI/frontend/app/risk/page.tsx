'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { evaluateRisk, getRiskSummary } from '@/services/api/phase4';
import { InstrumentSearch } from '@/components/market/InstrumentSearch';
import type { RedFlagSummary } from '@equitylensai/shared';
import type { InstrumentSummary } from '@/types';

function RiskContent() {
  const params = useSearchParams();
  const router = useRouter();
  const [symbol, setSymbol] = useState((params.get('symbol') ?? 'RELIANCE').toUpperCase());
  const [exchange, setExchange] = useState((params.get('exchange') ?? 'NSE').toUpperCase());
  const [summary, setSummary] = useState<RedFlagSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    void getRiskSummary(`${exchange}:${symbol}`)
      .then(setSummary)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Risk data unavailable'))
      .finally(() => setLoading(false));
  }, [symbol, exchange]);

  const reEvaluate = async () => {
    setBusy(true);
    try {
      await evaluateRisk(`${exchange}:${symbol}`);
      const next = await getRiskSummary(`${exchange}:${symbol}`);
      setSummary(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-evaluation failed');
    } finally {
      setBusy(false);
    }
  };

  const onSelect = (item: InstrumentSummary) => {
    setSymbol(item.symbol);
    setExchange(item.exchange);
    router.replace(`/risk?symbol=${item.symbol}&exchange=${item.exchange}`);
  };

  const flags = summary?.flags ?? [];

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Financial Red Flags</h1>
          <p className="mt-1 text-sm text-slate-400">
            Deterministic rules for {symbol} on {exchange}.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void reEvaluate()}
          className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy ? 'Evaluating…' : 'Re-evaluate'}
        </button>
      </div>

      <div className="max-w-xl">
        <InstrumentSearch onSelect={onSelect} selectedSymbol={symbol} />
      </div>

      {loading && (
        <div className="h-32 animate-pulse rounded-2xl border border-white/10 bg-slate-900/50" />
      )}
      {error && <p className="text-sm text-rose-300">{error}</p>}

      {!loading && !error && flags.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-600 p-8 text-center text-sm text-slate-400">
          No active flags for this company. Try re-evaluate after financial data updates.
        </div>
      )}

      <div className="grid gap-3">
        {flags.map((flag) => (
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