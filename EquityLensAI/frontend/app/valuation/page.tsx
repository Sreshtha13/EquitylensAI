'use client';

import { FormEvent, Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { InstrumentSearch } from '@/components/market/InstrumentSearch';
import type { InstrumentSummary } from '@/types';
import { useRouter } from 'next/navigation';
import {
  calculateValuationModel,
  createValuationModel,
  getValuationInputs,
  getValuationModel,
  getValuationPeers,
  listValuationModels,
  reproduceValuationModel,
  runValuationScenarios,
  runValuationSensitivity,
  updateValuationModel,
} from '@/services/api/phase4';
import type { ValuationCalculationResult, ValuationFinancialInputs, ValuationModel } from '@equitylensai/shared';

const METHODS = [
  { id: 'dcf', label: 'DCF' },
  { id: 'pe', label: 'P/E' },
  { id: 'pb', label: 'P/B' },
  { id: 'ev_ebitda', label: 'EV/EBITDA' },
  { id: 'peers', label: 'Peers' },
] as const;

function ValuationStudio() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [symbol, setSymbol] = useState((params.get('symbol') ?? 'RELIANCE').toUpperCase());
  const [exchange, setExchange] = useState((params.get('exchange') ?? 'NSE').toUpperCase());
  const [method, setMethod] = useState<(typeof METHODS)[number]['id']>('dcf');
  const [inputs, setInputs] = useState<ValuationFinancialInputs | null>(null);
  const [models, setModels] = useState<ValuationModel[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [assumptions, setAssumptions] = useState<Record<string, number | string>>({
    wacc: 0.11,
    terminalGrowth: 0.03,
    revenueGrowth: 0.06,
    ebitMargin: 0.12,
    taxRate: 0.25,
    forecastYears: 5,
    targetPe: 18,
    targetPb: 3,
    targetEvEbitda: 10,
    source: 'system-suggested',
  });
  const [result, setResult] = useState<ValuationCalculationResult | null>(null);
  const [sensitivity, setSensitivity] = useState<Awaited<ReturnType<typeof runValuationSensitivity>> | null>(null);
  const [scenarios, setScenarios] = useState<Awaited<ReturnType<typeof runValuationScenarios>> | null>(null);
  const [peers, setPeers] = useState<string[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const forecasts = useMemo(() => {
    const rows = result?.details?.forecasts;
    return Array.isArray(rows) ? (rows as Array<Record<string, number>>) : [];
  }, [result]);

  useEffect(() => {
    void getValuationInputs(symbol, exchange)
      .then(setInputs)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Inputs unavailable'));
    if (isAuthenticated) {
      void listValuationModels()
        .then((data) => setModels(data.models))
        .catch(() => setModels([]));
      void getValuationPeers(`${exchange}:${symbol}`, exchange)
        .then((data) => setPeers(data.comparison.companies.map((company) => company.symbol).filter((item) => item !== symbol)))
        .catch(() => setPeers([]));
    }
  }, [symbol, exchange, isAuthenticated]);

  useEffect(() => {
    if (!activeId || !isAuthenticated) return;
    const handle = window.setTimeout(() => {
      void calculateValuationModel(activeId, assumptions)
        .then((calculated) => setResult(calculated.result))
        .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Calculation unavailable'));
    }, 400);
    return () => window.clearTimeout(handle);
  }, [activeId, assumptions, isAuthenticated]);

  async function createModel(event: FormEvent) {
    event.preventDefault();
    const model = await createValuationModel({ symbol, exchange, method });
    setActiveId(model.id);
    setAssumptions((current) => {
      const next: Record<string, number | string> = { ...current, source: 'system-suggested' };
      for (const [key, value] of Object.entries(model.assumptions ?? {})) {
        if (typeof value === 'number' || typeof value === 'string') next[key] = value;
      }
      return next;
    });
    const listed = await listValuationModels();
    setModels(listed.models);
  }

  async function reopen(id: string) {
    const model = await getValuationModel(id);
    setActiveId(id);
    setMethod(model.method);
    setAssumptions((current) => {
      const next: Record<string, number | string> = { ...current };
      for (const [key, value] of Object.entries(model.assumptions ?? {})) {
        if (typeof value === 'number' || typeof value === 'string') next[key] = value;
      }
      return next;
    });
    if (model.result) {
      setResult(model.result);
    } else if (model.snapshot) {
      const reproduced = await reproduceValuationModel(id);
      setResult(reproduced.result);
    }
  }

  function updateAssumption(key: string, value: number) {
    setAssumptions((current) => ({ ...current, [key]: value, source: 'user-edited' }));
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Valuation Studio</h1>
        <p className="mt-1 text-sm text-slate-400">
          Deterministic DCF and multiples. Missing inputs stay unavailable. Gemini does not perform the math.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {METHODS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setMethod(item.id);
              if (activeId) {
                void updateValuationModel(activeId, { method: item.id });
              }
            }}
            className={`rounded-lg px-3 py-1.5 text-xs ${
              method === item.id ? 'bg-sky-500 text-white' : 'border border-white/10 text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="max-w-xl">
        <InstrumentSearch
          onSelect={(item: InstrumentSummary) => {
            setSymbol(item.symbol);
            setExchange(item.exchange);
            router.replace(`/valuation?symbol=${item.symbol}&exchange=${item.exchange}`);
          }}
          selectedSymbol={symbol}
        />
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={(event) => void createModel(event)}>
        <input
          value={symbol}
          onChange={(event) => setSymbol(event.target.value.toUpperCase())}
          className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
          aria-label="Symbol"
        />
        <input
          value={exchange}
          onChange={(event) => setExchange(event.target.value.toUpperCase())}
          className="w-24 rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
          aria-label="Exchange"
        />
        <button
          type="submit"
          disabled={!isAuthenticated}
          className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Create model
        </button>
      </form>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-sm text-slate-300">
        <h2 className="font-semibold text-white">Historical inputs</h2>
        <p className="mt-2">Source: {inputs?.source ?? 'unavailable'} · Period: {inputs?.periodEndDate ?? 'unavailable'}</p>
        <p>Revenue: {inputs?.revenue ?? 'unavailable'}</p>
        <p>EBIT: {inputs?.ebit ?? 'unavailable'}</p>
        <p>EBITDA: {inputs?.ebitda ?? 'unavailable'}</p>
        <p>D&A: {inputs?.depreciationAmortization ?? 'unavailable'}</p>
        <p>Capex: {inputs?.capex ?? 'unavailable'}</p>
        <p>Net debt: {inputs?.netDebt ?? 'unavailable'}</p>
        <p>Shares: {inputs?.sharesOutstanding ?? 'unavailable'}</p>
        <p>EPS: {inputs?.eps ?? 'unavailable'} · Forward consensus EPS: unavailable</p>
        {(inputs?.limitations ?? []).map((item) => (
          <p key={item} className="text-xs text-amber-200">
            {item}
          </p>
        ))}
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
          <h2 className="text-sm font-semibold text-white">Assumptions</h2>
          <p className="mt-1 text-xs text-slate-500">
            {assumptions.source === 'user-edited' ? 'User-edited assumptions' : 'System-suggested assumptions'}
          </p>
          {(method === 'dcf'
            ? ['wacc', 'terminalGrowth', 'revenueGrowth', 'ebitMargin', 'taxRate', 'forecastYears']
            : method === 'pe'
              ? ['targetPe']
              : method === 'pb'
                ? ['targetPb']
                : method === 'ev_ebitda'
                  ? ['targetEvEbitda']
                  : []
          ).map((key) => (
            <label key={key} className="mt-3 block text-xs text-slate-400">
              {key}
              <input
                type="number"
                step="0.005"
                value={Number(assumptions[key] ?? 0)}
                onChange={(event) => updateAssumption(key, Number(event.target.value))}
                className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </label>
          ))}
          {method === 'peers' && (
            <div className="mt-3 space-y-2 text-xs text-slate-300">
              {peers.map((peer) => (
                <label key={peer} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!excluded.includes(peer)}
                    onChange={(event) =>
                      setExcluded((current) =>
                        event.target.checked ? current.filter((item) => item !== peer) : [...current, peer],
                      )
                    }
                  />
                  {peer}
                </label>
              ))}
              <button
                type="button"
                onClick={() =>
                  void getValuationPeers(`${exchange}:${symbol}`, exchange, [], excluded).then((data) =>
                    setError(data.skippedMixedCurrency.join(' ') || null),
                  )
                }
                className="rounded-lg border border-white/10 px-3 py-1.5"
              >
                Refresh peers
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => activeId && void runValuationSensitivity(activeId).then(setSensitivity)}
            className="mt-4 rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-200"
          >
            Sensitivity
          </button>
          <button
            type="button"
            onClick={() => activeId && void runValuationScenarios(activeId).then(setScenarios)}
            className="mt-2 rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-200"
          >
            Scenarios
          </button>
          <p className="mt-3 text-sm text-slate-200">
            {result
              ? result.available
                ? `Per share: ${result.perShareValue ?? 'unavailable'} ${result.currency ?? ''}`
                : result.limitations.join(' ')
              : 'No calculation yet.'}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
          <h2 className="text-sm font-semibold text-white">Saved models</h2>
          <ul className="mt-3 space-y-2">
            {models.map((model) => (
              <li key={model.id}>
                <button type="button" onClick={() => void reopen(model.id)} className="text-sm text-sky-300">
                  {model.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
      {forecasts.length > 0 && (
        <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-xs text-slate-300">
          <h2 className="text-sm font-semibold text-white">Forecasts</h2>
          <ul className="mt-3 space-y-1">
            {forecasts.map((row) => (
              <li key={row.year}>
                Year {row.year}: revenue {row.revenue ?? 'unavailable'} · FCFF {row.fcff ?? 'unavailable'}
              </li>
            ))}
          </ul>
        </section>
      )}
      {sensitivity && (
        <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-xs text-slate-300">
          <h2 className="text-sm font-semibold text-white">WACC vs terminal growth</h2>
          <table className="mt-3 min-w-full">
            <tbody>
              {sensitivity.waccVsTerminalGrowth.values.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((value, colIndex) => (
                    <td key={colIndex} className="border border-white/10 px-2 py-1">
                      {value ?? 'unavailable'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {scenarios && (
        <section className="grid gap-3 md:grid-cols-3">
          {(['bull', 'base', 'bear'] as const).map((key) => (
            <article key={key} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-sm text-slate-300">
              <h3 className="font-semibold capitalize text-white">{key}</h3>
              <p className="mt-1 text-xs text-slate-500">{scenarios[key]?.source ?? 'system-suggested'}</p>
              <p className="mt-2">
                Per share: {scenarios[key]?.result.perShareValue ?? 'unavailable'}
              </p>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

export default function ValuationPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-400">Loading studio…</div>}>
      <ValuationStudio />
    </Suspense>
  );
}
