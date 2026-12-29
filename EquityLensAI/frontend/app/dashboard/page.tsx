'use client';

import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { useUnreadNotificationsCount } from '@/hooks/useNotifications';
import { useQuery } from '@tanstack/react-query';
import { listPortfolios } from '@/services/api/portfolio';
import { listWatchlists } from '@/services/api/watchlists';
import { useAlerts } from '@/hooks/useAlerts';
import { useMarketOverview } from '@/hooks/useMarket';
import { useAppPreferences } from '@/hooks/useAppPreferences';
import { RequireAuth } from '@/components/auth/RequireAuth';

function DashboardContent() {
  const { profile, user } = useAuth();
  const { defaultExchange } = useAppPreferences();
  const market = defaultExchange === 'US' ? 'us' : 'nse';
  const { data: overview } = useMarketOverview(market);
  const { data: unread } = useUnreadNotificationsCount();
  const { data: portfolios } = useQuery({
    queryKey: ['portfolios'],
    queryFn: listPortfolios,
  });
  const { data: watchlists } = useQuery({
    queryKey: ['watchlists'],
    queryFn: listWatchlists,
  });
  const { data: alerts } = useAlerts();

  const name =
    profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Investor';

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10">
      <div>
        <h1 className="text-3xl font-bold text-white">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">Welcome back, {name}.</p>
      </div>

      <StatGrid
        items={[
          { label: 'Portfolios', value: String(portfolios?.length ?? 0), href: '/portfolio' },
          { label: 'Watchlists', value: String(watchlists?.length ?? 0), href: '/watchlists' },
          {
            label: 'Active alerts',
            value: String(alerts?.rules?.length ?? 0),
            href: '/alerts',
          },
          {
            label: 'Unread notifications',
            value: String(unread?.unreadCount ?? 0),
            href: '/notifications',
          },
        ]}
      />

      <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
        <h2 className="text-sm font-semibold text-white">Market snapshot</h2>
        <p className="mt-1 text-xs text-slate-400 capitalize">
          {overview
            ? `${overview.source} · ${overview.freshness} · ${overview.indices?.length ?? 0} indices`
            : 'Loading market overview…'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/market" className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white">
            Markets
          </Link>
          <Link href="/screener" className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-200">
            Screener
          </Link>
          <Link href="/research" className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-200">
            Research
          </Link>
          <Link href="/calendar" className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-200">
            Calendar
          </Link>
        </div>
      </section>
    </main>
  );
}

function StatGrid({
  items,
}: {
  items: Array<{ label: string; value: string; href: string }>;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          className="rounded-xl border border-white/10 bg-slate-950/50 p-4 transition hover:border-sky-500/40"
        >
          <p className="text-[10px] uppercase tracking-wide text-slate-500">{item.label}</p>
          <p className="mt-1 text-2xl font-bold text-white">{item.value}</p>
        </Link>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth redirectTo="/dashboard">
      <DashboardContent />
    </RequireAuth>
  );
}