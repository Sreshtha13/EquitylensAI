'use client';

import { useQuery } from '@tanstack/react-query';
import {
  getPortfolioXirr,
  getPortfolioTwr,
  getPortfolioRisk,
  getCapitalGains,
  getDividendSummary,
  listBrokers,
} from '@/services/api/phase5';
import type { PortfolioPerformanceRange } from '@equitylensai/shared';
import { useState, type ReactNode } from 'react';
import { TwrRangeSelector } from '@/components/portfolio/PortfolioIntelligenceExtras';
import { useAppPreferences } from '@/hooks/useAppPreferences';
import { formatMoney } from '@/utils/format';

export function PortfolioIntelligencePanel({ portfolioId }: { portfolioId: string }) {
  const [twrRange, setTwrRange] = useState<PortfolioPerformanceRange>('1Y');
  const { preferredCurrency } = useAppPreferences();

  const xirrQ = useQuery({
    queryKey: ['portfolio-xirr', portfolioId],
    queryFn: () => getPortfolioXirr(portfolioId),
  });
  const twrQ = useQuery({
    queryKey: ['portfolio-twr', portfolioId, twrRange],
    queryFn: () => getPortfolioTwr(portfolioId, twrRange),
  });
  const riskQ = useQuery({
    queryKey: ['portfolio-risk', portfolioId],
    queryFn: () => getPortfolioRisk(portfolioId),
  });
  const taxQ = useQuery({
    queryKey: ['portfolio-tax', portfolioId],
    queryFn: () => getCapitalGains(portfolioId),
  });
  const divsQ = useQuery({
    queryKey: ['portfolio-dividends', portfolioId],
    queryFn: () => getDividendSummary(portfolioId),
  });
  const brokersQ = useQuery({
    queryKey: ['portfolio-brokers', portfolioId],
    queryFn: () => listBrokers(portfolioId),
  });

  const xirr = xirrQ.data;
  const twr = twrQ.data;
  const risk = riskQ.data;
  const tax = taxQ.data;
  const divs = divsQ.data;
  const brokers = brokersQ.data;

  const xirrDisplay =
    xirr?.status === 'ok' && xirr.xirrPercent !== null
      ? `${xirr.xirrPercent.toFixed(2)}%`
      : xirrQ.isError
        ? 'Error'
        : xirr?.message || xirr?.status || '—';

  const twrDisplay =
    twr?.status === 'ok' && twr.twrPercent !== null
      ? `${twr.twrPercent.toFixed(2)}%`
      : twrQ.isError
        ? 'Error'
        : twr?.status ?? '—';

  return (
    <div className="flex flex-col gap-6">
      <StatGrid
        items={[
          {
            label: 'Portfolio XIRR',
            value: xirrDisplay,
            ...(xirr?.terminalValueIncluded ? { hint: 'Includes terminal NAV' } : {}),
            ...(xirrQ.isError ? { error: (xirrQ.error as Error).message } : {}),
          },
          {
            label: `TWR (${twrRange})`,
            value: twrDisplay,
            ...(twr?.calculationNotes?.[0] ? { hint: twr.calculationNotes[0] } : {}),
            ...(twrQ.isError ? { error: (twrQ.error as Error).message } : {}),
            extra: <TwrRangeSelector value={twrRange} onChange={setTwrRange} />,
          },
          {
            label: 'Dividends received',
            value: divs
              ? formatMoney(divs.totalReceived, preferredCurrency)
              : divsQ.isError
                ? 'Error'
                : '…',
            ...(divsQ.isError ? { error: (divsQ.error as Error).message } : {}),
          },
          {
            label: 'Broker accounts',
            value: brokersQ.isError ? 'Error' : String(brokers?.length ?? 0),
            ...(brokersQ.isError ? { error: (brokersQ.error as Error).message } : {}),
          },
        ]}
      />

      {riskQ.isError && (
        <QueryError label="Risk analytics" message={(riskQ.error as Error).message} />
      )}
      {risk && (
        <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
          <h3 className="text-sm font-bold text-white">Risk & concentration</h3>
          <ul className="mt-2 grid gap-2 text-xs text-slate-300 sm:grid-cols-3">
            <li>Top holding: {risk.concentration.topHoldingWeight ?? '—'}%</li>
            <li>Top 5: {risk.concentration.top5Weight ?? '—'}%</li>
            <li>Top 10: {risk.concentration.top10Weight ?? '—'}%</li>
          </ul>
          {risk.limitations?.length > 0 && (
            <p className="mt-2 text-[11px] text-amber-300/90">{risk.limitations.join(' ')}</p>
          )}
        </section>
      )}

      {taxQ.isError && (
        <QueryError label="Capital gains" message={(taxQ.error as Error).message} />
      )}
      {tax && (
        <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
          <h3 className="text-sm font-bold text-white">Capital gains (FIFO, estimated)</h3>
          <p className="mt-1 text-xs text-slate-400">{tax.disclaimer}</p>
          <p className="mt-2 text-xs text-slate-300">
            FY {tax.financialYear} · STCG {formatMoney(tax.totalStcg, preferredCurrency)} · LTCG{' '}
            {formatMoney(tax.totalLtcg, preferredCurrency)} · Rule {tax.ruleVersionCode ?? 'n/a'}
          </p>
          <p className="text-[11px] text-amber-300">Status: {tax.status}</p>
        </section>
      )}
    </div>
  );
}

function QueryError({ label, message }: { label: string; message: string }) {
  return (
    <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-200">
      {label}: {message}
    </div>
  );
}

function StatGrid({
  items,
}: {
  items: Array<{
    label: string;
    value: string;
    hint?: string;
    error?: string;
    extra?: ReactNode;
  }>;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
          <p className="text-[10px] uppercase tracking-wide text-slate-500">{item.label}</p>
          <p className="mt-1 text-lg font-bold text-white">{item.value}</p>
          {item.hint && <p className="mt-1 text-[10px] text-slate-500">{item.hint}</p>}
          {item.error && <p className="mt-1 text-[10px] text-rose-300">{item.error}</p>}
          {item.extra && <div className="mt-2">{item.extra}</div>}
        </div>
      ))}
    </div>
  );
}