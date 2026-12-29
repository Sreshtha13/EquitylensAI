'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { listCalendarEvents } from '@/services/api/phase5';

type ViewMode = 'list' | 'month';

export default function InvestmentCalendarPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [view, setView] = useState<ViewMode>('list');
  const [monthOffset, setMonthOffset] = useState(0);

  const { from, to, label } = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    return {
      from: start.toISOString().split('T')[0]!,
      to: end.toISOString().split('T')[0]!,
      label: start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    };
  }, [monthOffset]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['calendar-events', from, to],
    queryFn: () => listCalendarEvents({ from, to }),
  });

  if (authLoading) {
    return <div className="p-10 text-slate-400">Loading…</div>;
  }

  const events = data?.events ?? [];

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Investment Calendar</h1>
          <p className="mt-1 text-sm text-slate-400">
            Corporate actions, earnings, and exchange announcements with source attribution. Dates
            marked estimated when ex-date is not confirmed.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setView('list')}
            className={`rounded-lg px-3 py-1.5 text-sm ${view === 'list' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            List
          </button>
          <button
            type="button"
            onClick={() => setView('month')}
            className={`rounded-lg px-3 py-1.5 text-sm ${view === 'month' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            Month
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 p-4">
        <button
          type="button"
          className="text-sm text-sky-300"
          onClick={() => setMonthOffset((m) => m - 1)}
        >
          ← Previous
        </button>
        <span className="text-sm font-semibold text-white">{label}</span>
        <button
          type="button"
          className="text-sm text-sky-300"
          onClick={() => setMonthOffset((m) => m + 1)}
        >
          Next →
        </button>
      </div>

      {isLoading && <p className="text-slate-400">Loading events…</p>}
      {error && (
        <p className="text-red-300">{error instanceof Error ? error.message : 'Failed to load calendar.'}</p>
      )}

      {!isLoading && events.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
          No events in this period. Ingest company events via{' '}
          <code className="text-sky-300">GET /api/v1/calendar/events/ingest/:symbol</code> or browse
          announcements on company pages.
        </div>
      )}

      {view === 'list' && (
        <ul className="flex flex-col gap-3">
          {events.map((evt) => (
            <li
              key={evt.id}
              className="rounded-xl border border-white/10 bg-slate-950/50 p-4 hover:border-sky-500/30"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">{evt.eventType}</p>
                  <p className="font-semibold text-white">{evt.title}</p>
                  <p className="text-sm text-slate-400">
                    {evt.symbol} · {evt.exchange} ·{' '}
                    {evt.eventDateConfirmed ? evt.eventDate : `${evt.eventDate} (estimated)`}
                  </p>
                </div>
                <Link
                  href={`/stocks/${evt.exchange.toLowerCase()}/${evt.symbol}`}
                  className="text-sm text-sky-400 hover:underline"
                >
                  Company →
                </Link>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Source: {evt.sourceProvider} · {evt.verificationStatus}
              </p>
            </li>
          ))}
        </ul>
      )}

      {view === 'month' && (
        <motionMonthGrid events={events} label={label} />
      )}

      {!isAuthenticated && (
        <p className="text-xs text-slate-500">
          Sign in to manage event subscriptions and reminders from Settings.
        </p>
      )}
    </div>
  );
}

function motionMonthGrid({
  events,
  label,
}: {
  events: Array<{ id: string; eventDate: string; title: string; symbol: string }>;
  label: string;
}) {
  const byDate = new Map<string, typeof events>();
  for (const e of events) {
    const list = byDate.get(e.eventDate) ?? [];
    list.push(e);
    byDate.set(e.eventDate, list);
  }
  return (
    <div className="rounded-xl border border-white/10 p-4">
      <p className="mb-3 text-sm text-slate-400">{label} — {events.length} events</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {Array.from(byDate.entries()).map(([date, items]) => (
          <div key={date} className="rounded-lg bg-slate-900/80 p-3">
            <p className="text-xs font-semibold text-sky-300">{date}</p>
            <ul className="mt-1 space-y-1">
              {items.map((i) => (
                <li key={i.id} className="text-xs text-slate-300">
                  {i.symbol}: {i.title.slice(0, 60)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}