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
import { useState } from 'react';

export function PortfolioIntelligencePanel({ portfolioId }: { portfolioId: string }) {
  const [twrRange, setTwrRange] = useState<PortfolioPerformanceRange>('1Y');

  const { data: xirr } = useQuery({
    queryKey: ['portfolio-xirr', portfolioId],
    queryFn: () => getPortfolioXirr(portfolioId),
  });
  const { data: twr } = useQuery({
    queryKey: ['portfolio-twr', portfolioId, twrRange],
    queryFn: () => getPortfolioTwr(portfolioId, twrRange),
  });
  const { data: risk } = useQuery({
    queryKey: ['portfolio-risk', portfolioId],
    queryFn: () => getPortfolioRisk(portfolioId),
  });
  const { data: tax } = useQuery({
    queryKey: ['portfolio-tax', portfolioId],
    queryFn: () => getCapitalGains(portfolioId),
  });
  const { data: divs } = useQuery({
    queryKey: ['portfolio-dividends', portfolioId],
    queryFn: () => getDividendSummary(portfolioId),
  });
  const { data: brokers } = useQuery({
    queryKey: ['portfolio-brokers', portfolioId],
    queryFn: () => listBrokers(portfolioId),
  });

  const xirrDisplay =
    xirr?.status === 'ok' && xirr.xirrPercent !== null
      ? `${xirr.xirrPercent.toFixed(2)}%`
      : xirr?.message || xirr?.status || '—';

  const twrDisplay =
    twr?.status === 'ok' && twr.twrPercent !== null
      ? `${twr.twrPercent.toFixed(2)}%`
      : twr?.status ?? '—';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <span>TWR range</span>
        <select
          value={twrRange}
          onChange={(e) => setTwrRange(e.target.value as PortfolioPerformanceRange)}
          className="rounded-lg border border-white/10 bg-slate-950 px-2 py-1 text-xs text-white"
        >
          {(['1M', '3M', '6M', '1Y', '3Y', 'ALL'] as PortfolioPerformanceRange[]).map((range) => (
            <option key={range} value={range}>
              {range}
            </option>
          ))}
        </select>
      </div>
      <MetricGrid
        items={[
          { label: 'Portfolio XIRR', value: xirrDisplay, hint: xirr?.terminalValueIncluded ? 'Includes terminal NAV' : '' },
          { label: `TWR (${twrRange})`, value: twrDisplay, hint: twr?.calculationNotes?.[0] },
          { label: 'Dividends received', value: divs ? `₹${divs.totalReceived.toLocaleString('en-IN')}` : '…' },
          { label: 'Broker accounts', value: String(brokers?.length ?? 0) },
        ]}
      />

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

      {tax && (
        <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
          <h3 className="text-sm font-bold text-white">Capital gains (FIFO, estimated)</h3>
          <p className="mt-1 text-xs text-slate-400">{tax.disclaimer}</p>
          <p className="mt-2 text-xs text-slate-300">
            FY {tax.financialYear} · STCG ₹{tax.totalStcg.toLocaleString('en-IN')} · LTCG ₹
            {tax.totalLtcg.toLocaleString('en-IN')} · Rule {tax.ruleVersionCode ?? 'n/a'}
          </p>
          <p className="text-[11px] text-amber-300">Status: {tax.status}</p>
        </section>
      )}
    </div>
  );
}

function MetricGrid({
  items,
}: {
  items: Array<{ label: string; value: string; hint?: string | undefined }>;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
          <p className="text-[10px] uppercase tracking-wide text-slate-500">{item.label}</p>
          <p className="mt-1 text-lg font-bold text-white">{item.value}</p>
          {item.hint && <p className="mt-1 text-[10px] text-slate-500">{item.hint}</p>}
        </div>
      ))}
    </div>
  );
}