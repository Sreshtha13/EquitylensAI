'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usePortfolios } from '@/hooks/usePortfolio';
import { useAlerts } from '@/hooks/useAlerts';
import { useQuery } from '@tanstack/react-query';
import { listWatchlists } from '@/services/api/watchlists';
import { listNotifications } from '@/services/api/notifications';
import { getMarketOverview } from '@/services/api/market';

export default function DashboardPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const portfolios = usePortfolios();
  const alerts = useAlerts({ limit: 5 });
  const watchlists = useQuery({
    queryKey: ['watchlists'],
    queryFn: listWatchlists,
    enabled: isAuthenticated,
  });
  const notifications = useQuery({
    queryKey: ['notifications', 'dashboard'],
    queryFn: () => listNotifications({ limit: 5 }),
    enabled: isAuthenticated,
  });
  const market = useQuery({
    queryKey: ['market', 'overview', 'nse'],
    queryFn: () => getMarketOverview('nse'),
  });

  if (authLoading) {
    return <div className="p-10 text-sm text-slate-400">Loading dashboard…</div>;
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="mt-2 text-sm text-slate-400">Sign in to see portfolios, watchlists, and alerts.</p>
        <Link
          href="/login?redirect=/dashboard"
          className="mt-6 inline-flex rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-3xl font-bold text-white">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">
          Live market snapshot plus your portfolios, watchlists, alerts, and notifications.
        </p>
      </div>

      <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
        <h2 className="text-sm font-semibold text-white">NSE overview</h2>
        {market.isLoading && <p className="mt-2 text-xs text-slate-400">Loading market overview…</p>}
        {market.error && (
          <p className="mt-2 text-xs text-rose-300">
            {market.error instanceof Error ? market.error.message : 'Market overview unavailable.'}
          </p>
        )}
        {market.data && (
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {market.data.indices.map((index) => (
              <li key={index.symbol} className="rounded-xl bg-slate-950/60 p-3">
                <p className="text-xs text-slate-400">{index.name || index.symbol}</p>
                <p className="text-lg font-semibold text-white">{index.value ?? '—'}</p>
                <p className="text-[11px] text-slate-500">
                  {market.data?.freshness}
                  {market.data?.isStale ? ' · stale' : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <DashboardCard
          title="Portfolios"
          href="/portfolio"
          loading={portfolios.isLoading}
          error={portfolios.error}
          empty={(portfolios.data ?? []).length === 0}
          emptyLabel="No portfolios yet."
        >
          <ul className="space-y-2">
            {(portfolios.data ?? []).slice(0, 5).map((portfolio) => (
              <li key={portfolio.id}>
                <Link href={`/portfolio/${portfolio.id}`} className="text-sm text-sky-300 hover:underline">
                  {portfolio.name}
                </Link>
              </li>
            ))}
          </ul>
        </DashboardCard>

        <DashboardCard
          title="Watchlists"
          href="/watchlists"
          loading={watchlists.isLoading}
          error={watchlists.error}
          empty={(watchlists.data ?? []).length === 0}
          emptyLabel="No watchlists yet."
        >
          <ul className="space-y-2">
            {(watchlists.data ?? []).slice(0, 5).map((watchlist) => (
              <li key={watchlist.id}>
                <Link href={`/watchlists/${watchlist.id}`} className="text-sm text-sky-300 hover:underline">
                  {watchlist.name}
                </Link>
              </li>
            ))}
          </ul>
        </DashboardCard>

        <DashboardCard
          title="Alerts"
          href="/alerts"
          loading={alerts.isLoading}
          error={alerts.error}
          empty={(alerts.data?.rules ?? []).length === 0}
          emptyLabel="No alert rules yet."
        >
          <ul className="space-y-2">
            {(alerts.data?.rules ?? []).slice(0, 5).map((rule) => (
              <li key={rule.id} className="text-sm text-slate-300">
                {rule.name} · {rule.enabled ? 'enabled' : 'disabled'}
              </li>
            ))}
          </ul>
        </DashboardCard>

        <DashboardCard
          title="Notifications"
          href="/notifications"
          loading={notifications.isLoading}
          error={notifications.error}
          empty={(notifications.data?.items ?? []).length === 0}
          emptyLabel="No notifications yet."
        >
          <ul className="space-y-2">
            {(notifications.data?.items ?? []).slice(0, 5).map((item) => (
              <li key={item.id} className="text-sm text-slate-300">
                {item.title}
              </li>
            ))}
          </ul>
        </DashboardCard>
      </div>
    </div>
  );
}

function DashboardCard({
  title,
  href,
  loading,
  error,
  empty,
  emptyLabel,
  children,
}: {
  title: string;
  href: string;
  loading: boolean;
  error: unknown;
  empty: boolean;
  emptyLabel: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <Link href={href} className="text-xs text-sky-300 hover:underline">
          Open
        </Link>
      </div>
      {loading && <p className="mt-3 text-xs text-slate-400">Loading…</p>}
      {error ? (
        <p className="mt-3 text-xs text-rose-300">
          {error instanceof Error ? error.message : `Could not load ${title.toLowerCase()}.`}
        </p>
      ) : null}
      {!loading && !error && empty && <p className="mt-3 text-xs text-slate-400">{emptyLabel}</p>}
      {!loading && !error && !empty && <div className="mt-3">{children}</div>}
    </section>
  );
}
