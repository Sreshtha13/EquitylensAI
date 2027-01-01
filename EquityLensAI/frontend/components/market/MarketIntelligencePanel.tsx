'use client';

import Link from 'next/link';
import { useMarketOverview } from '@/hooks/useMarket';
import type { Market } from '@/types';

type OverviewMarket = Extract<Market, 'nse' | 'us'>;

type MarketIntelligencePanelProps = {
  market: OverviewMarket;
};

function UnavailableCard({
  title,
  summary,
  details,
}: {
  title: string;
  summary: string;
  details: string[];
}) {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-dashed border-white/15 bg-slate-900/50 p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-300">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">{summary}</p>
        </div>
      </div>
      <ul className="mt-4 space-y-1.5 border-t border-white/5 pt-3 text-[11px] text-slate-500">
        {details.map((line) => (
          <li key={line} className="flex gap-2">
            <span className="text-slate-600">•</span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MarketIntelligencePanel({ market }: MarketIntelligencePanelProps) {
  const { data: overview, isLoading } = useMarketOverview(market);

  if (isLoading && !overview) {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-2xl border border-white/5 bg-slate-800/40" />
        ))}
      </div>
    );
  }

  if (!overview) return null;

  const breadth = overview.breadth;
  const flows = overview.institutionalActivity;
  const earnings = overview.upcomingEarnings ?? [];
  const breadthAvailable = breadth?.status === 'available';

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {breadthAvailable && breadth ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Market breadth</h3>
          <p className="mt-2 text-2xl font-bold text-white">
            <span className="text-emerald-400">{breadth.advances ?? '—'}</span>
            <span className="mx-2 text-slate-600">/</span>
            <span className="text-rose-400">{breadth.declines ?? '—'}</span>
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Advances vs declines · {breadth.universe}
          </p>
          {breadth.advanceDeclineRatio !== null && (
            <p className="mt-2 text-xs text-slate-500">
              A/D ratio {breadth.advanceDeclineRatio.toFixed(2)}
            </p>
          )}
        </div>
      ) : (
        <UnavailableCard
          title="Market breadth"
          summary="Exchange-wide advance/decline counts are not connected yet. We do not estimate or fabricate breadth from partial quote samples."
          details={[
            market === 'nse'
              ? 'Wire NSE/BSE official market statistics or a licensed vendor (e.g. exchange FTP, accredited data partner).'
              : 'Wire a US exchange or consolidated tape statistics feed for full-universe breadth.',
            'Backend field `breadth.status` will flip to `available` when a verified feed is integrated.',
          ]}
        />
      )}

      {flows?.status === 'available' ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Institutional flows
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[10px] uppercase text-slate-500">FII net (INR)</p>
              <p className="text-lg font-bold text-white">
                {flows.fiiNetInr !== null ? flows.fiiNetInr.toLocaleString() : '—'}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-slate-500">DII net (INR)</p>
              <p className="text-lg font-bold text-white">
                {flows.diiNetInr !== null ? flows.diiNetInr.toLocaleString() : '—'}
              </p>
            </div>
          </div>
          {flows.reportingDate && (
            <p className="mt-2 text-xs text-slate-500">As of {flows.reportingDate}</p>
          )}
        </div>
      ) : (
        <UnavailableCard
          title="Institutional flows (FII / DII)"
          summary={
            flows?.note ??
            'Daily foreign and domestic institutional cash-market flows require an official exchange statistics series.'
          }
          details={[
            'Integrate NSE published FII/FPI & DII provisional figures (or a licensed mirror with provenance).',
            'Map into `institutionalActivity` on GET /api/v1/market/overview — values stay null until sourced.',
          ]}
        />
      )}

      <div className="flex h-full flex-col rounded-2xl border border-white/10 bg-slate-900/70 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Upcoming events
          </h3>
          <Link
            href="/calendar"
            className="text-[11px] font-medium text-sky-400 hover:text-sky-300"
          >
            Calendar →
          </Link>
        </div>
        {earnings.length === 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-slate-400">
            No upcoming investment events in the next 30 days from the synchronized calendar. Open{' '}
            <Link href="/calendar" className="text-sky-400 hover:underline">
              Calendar
            </Link>{' '}
            to browse historical and upcoming company events.
          </p>
        ) : (
          <ul className="mt-3 max-h-36 space-y-2 overflow-y-auto text-xs">
            {earnings.slice(0, 6).map((e) => (
              <li key={`${e.symbol}-${e.eventDate}-${e.title}`} className="flex justify-between gap-2">
                <Link
                  href={`/stocks/${e.exchange.toLowerCase()}/${e.symbol}`}
                  className="min-w-0 font-semibold text-slate-200 hover:text-sky-300"
                >
                  <span className="block truncate">{e.symbol}</span>
                  <span className="block truncate text-[10px] font-normal text-slate-500">
                    {e.title}
                  </span>
                </Link>
                <span className="shrink-0 text-slate-500">{e.eventDate}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}