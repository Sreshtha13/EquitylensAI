'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createBroker,
  getConsolidatedHoldings,
  getImportReconciliation,
  getPortfolioTaxLots,
  listBrokers,
} from '@/services/api/phase5';
import type { PortfolioPerformanceRange } from '@equitylensai/shared';

export function PortfolioBrokersManager({ portfolioId }: { portfolioId: string }) {
  const queryClient = useQueryClient();
  const [brokerName, setBrokerName] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: brokers } = useQuery({
    queryKey: ['portfolio-brokers', portfolioId],
    queryFn: () => listBrokers(portfolioId),
  });

  const addBroker = async () => {
    if (!brokerName.trim()) return;
    setError(null);
    try {
      const payload: {
        brokerName: string;
        accountLabel?: string;
        isPrimary?: boolean;
      } = {
        brokerName: brokerName.trim(),
        isPrimary: (brokers?.length ?? 0) === 0,
      };
      const accountLabel = label.trim();
      if (accountLabel) payload.accountLabel = accountLabel;
      await createBroker(portfolioId, payload);
      setBrokerName('');
      setLabel('');
      await queryClient.invalidateQueries({ queryKey: ['portfolio-brokers', portfolioId] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add broker');
    }
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
      <h3 className="text-sm font-bold text-white">Broker accounts</h3>
      <ul className="mt-2 space-y-1 text-xs text-slate-300">
        {(brokers ?? []).length === 0 && <li>No brokers linked yet.</li>}
        {(brokers ?? []).map((b) => (
          <li key={b.id}>
            {b.brokerName}
            {b.accountLabel ? ` · ${b.accountLabel}` : ''}
            {b.isPrimary ? ' · primary' : ''}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          value={brokerName}
          onChange={(e) => setBrokerName(e.target.value)}
          placeholder="Broker name"
          className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white"
        />
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Account label (optional)"
          className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white"
        />
        <button
          type="button"
          onClick={() => void addBroker()}
          className="rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-white"
        >
          Add broker
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
    </section>
  );
}

export function PortfolioTaxLotsSection({ portfolioId }: { portfolioId: string }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['portfolio-tax-lots', portfolioId],
    queryFn: () => getPortfolioTaxLots(portfolioId),
  });

  const lots = (data?.lots ?? []) as Array<Record<string, unknown>>;

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
      <h3 className="text-sm font-bold text-white">FIFO tax lots</h3>
      {isLoading && <p className="mt-2 text-xs text-slate-400">Loading lots…</p>}
      {isError && (
        <p className="mt-2 text-xs text-rose-300">
          {(error as Error).message}{' '}
          <button type="button" className="underline" onClick={() => void refetch()}>
            Retry
          </button>
        </p>
      )}
      {!isLoading && !isError && lots.length === 0 && (
        <p className="mt-2 text-xs text-slate-400">No open lots from current ledger.</p>
      )}
      <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-[11px] text-slate-300">
        {lots.slice(0, 20).map((lot, i) => (
          <li key={i}>
            {String(lot.symbol ?? '—')} · qty {String(lot.quantity ?? '—')} · cost{' '}
            {String(lot.costBasis ?? lot.averageCost ?? '—')}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PortfolioConsolidatedSection({ portfolioId }: { portfolioId: string }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['portfolio-consolidated', portfolioId],
    queryFn: () => getConsolidatedHoldings(portfolioId),
  });

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
      <h3 className="text-sm font-bold text-white">Consolidated holdings</h3>
      {isLoading && <p className="mt-2 text-xs text-slate-400">Loading…</p>}
      {isError && (
        <p className="mt-2 text-xs text-rose-300">
          {(error as Error).message}{' '}
          <button type="button" className="underline" onClick={() => void refetch()}>
            Retry
          </button>
        </p>
      )}
      {data && (
        <p className="mt-2 text-xs text-slate-300">
          {data.consolidated.length} consolidated positions across{' '}
          {Object.keys(data.byBroker ?? {}).length} broker buckets.
        </p>
      )}
    </section>
  );
}

export function PortfolioReconciliationSection({ portfolioId }: { portfolioId: string }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['portfolio-reconciliation', portfolioId],
    queryFn: () => getImportReconciliation(portfolioId),
  });

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white">Import reconciliation</h3>
        <button
          type="button"
          onClick={() => void refetch()}
          className="text-xs text-sky-400 hover:underline"
        >
          Refresh
        </button>
      </div>
      {isLoading && <p className="mt-2 text-xs text-slate-400">Checking ledger…</p>}
      {isError && (
        <p className="mt-2 text-xs text-rose-300">{(error as Error).message}</p>
      )}
      {data && (
        <>
          <p className="mt-2 text-xs text-slate-300">
            Status: <span className="font-semibold">{data.status}</span> · {data.holdingsCount}{' '}
            holdings checked
          </p>
          {data.issues.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-amber-200">
              {data.issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-emerald-400">No reconciliation issues detected.</p>
          )}
        </>
      )}
    </section>
  );
}

export function TwrRangeSelector({
  value,
  onChange,
}: {
  value: PortfolioPerformanceRange;
  onChange: (range: PortfolioPerformanceRange) => void;
}) {
  const ranges: PortfolioPerformanceRange[] = ['1M', '3M', '6M', '1Y', '3Y', 'ALL'];
  return (
    <div className="flex flex-wrap gap-1">
      {ranges.map((range) => (
        <button
          key={range}
          type="button"
          onClick={() => onChange(range)}
          className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
            value === range ? 'bg-sky-500 text-white' : 'bg-slate-800 text-slate-400'
          }`}
        >
          {range}
        </button>
      ))}
    </div>
  );
}