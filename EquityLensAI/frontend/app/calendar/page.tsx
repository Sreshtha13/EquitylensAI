'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import {
  createCalendarReminder,
  listCalendarEvents,
  listCalendarReminders,
  listCalendarSubscriptions,
  upsertCalendarSubscription,
} from '@/services/api/phase5';

type ViewMode = 'list' | 'month';

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatEventType(eventType: string): string {
  return eventType.replace(/_/g, ' ');
}

export default function InvestmentCalendarPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [view, setView] = useState<ViewMode>('list');
  const [monthOffset, setMonthOffset] = useState(0);
  const [didAutoSelectMonth, setDidAutoSelectMonth] = useState(false);
  const [symbol, setSymbol] = useState('RELIANCE');
  const [exchange, setExchange] = useState('NSE');

  const { from, to, label } = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    return {
      from: toLocalIsoDate(start),
      to: toLocalIsoDate(end),
      label: start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    };
  }, [monthOffset]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['calendar-events', from, to],
    queryFn: () => listCalendarEvents({ from, to }),
  });

  const latestEvents = useQuery({
    queryKey: ['calendar-events', 'latest-window'],
    queryFn: () => {
      const now = new Date();
      const fromDate = new Date(now.getFullYear() - 2, now.getMonth(), 1);
      const toDate = new Date(now.getFullYear() + 1, now.getMonth() + 1, 0);
      return listCalendarEvents({
        from: toLocalIsoDate(fromDate),
        to: toLocalIsoDate(toDate),
        limit: 500,
      });
    },
  });

  useEffect(() => {
    if (didAutoSelectMonth || isLoading || latestEvents.isLoading) return;
    const monthEvents = data?.events ?? [];
    if (monthEvents.length > 0) {
      setDidAutoSelectMonth(true);
      return;
    }
    const available = latestEvents.data?.events ?? [];
    if (available.length === 0) {
      setDidAutoSelectMonth(true);
      return;
    }
    const latestDate = available[available.length - 1]?.eventDate;
    if (!latestDate) {
      setDidAutoSelectMonth(true);
      return;
    }
    const latest = new Date(`${latestDate}T00:00:00`);
    const now = new Date();
    const offset =
      (latest.getFullYear() - now.getFullYear()) * 12 + (latest.getMonth() - now.getMonth());
    setMonthOffset(offset);
    setDidAutoSelectMonth(true);
  }, [data?.events, didAutoSelectMonth, isLoading, latestEvents.data?.events, latestEvents.isLoading]);

  const subscriptions = useQuery({
    queryKey: ['calendar-subscriptions'],
    queryFn: listCalendarSubscriptions,
    enabled: isAuthenticated,
  });

  const reminders = useQuery({
    queryKey: ['calendar-reminders'],
    queryFn: listCalendarReminders,
    enabled: isAuthenticated,
  });

  const subscribeMutation = useMutation({
    mutationFn: () =>
      upsertCalendarSubscription({
        symbol,
        exchange,
        eventTypes: ['dividend', 'quarterly_results', 'stock_split', 'bonus_issue'],
        enabled: true,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['calendar-subscriptions'] });
    },
  });

  const reminderMutation = useMutation({
    mutationFn: (eventId: string) =>
      createCalendarReminder({
        eventId,
        remindAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['calendar-reminders'] });
    },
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
            Corporate actions, earnings, board meetings, and exchange announcements with source
            attribution. Dates marked estimated when an ex-date is not confirmed. Use Previous and
            Next to browse historical and upcoming months.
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

      {!isLoading && !error && events.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
          No investment events in this month. Events are synchronized automatically from stored
          announcements, corporate actions, and published financial results. Browse earlier or later
          months, or check company announcements for source filings.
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
                  <p className="text-xs uppercase tracking-wide text-slate-500">
                    {formatEventType(evt.eventType)}
                  </p>
                  <p className="font-semibold text-white">{evt.title}</p>
                  <p className="text-sm text-slate-400">
                    {evt.symbol} · {evt.exchange} ·{' '}
                    {evt.eventDateConfirmed ? evt.eventDate : `${evt.eventDate} (estimated)`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => reminderMutation.mutate(evt.id)}
                      className="text-xs text-sky-300 hover:underline"
                    >
                      Remind me
                    </button>
                  )}
                  <Link
                    href={`/stocks/${evt.exchange.toLowerCase()}/${evt.symbol}`}
                    className="text-sm text-sky-400 hover:underline"
                  >
                    Company →
                  </Link>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Source: {evt.sourceProvider} · {evt.verificationStatus}
                {evt.sourceUrl ? (
                  <>
                    {' · '}
                    <a
                      href={evt.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-400 hover:underline"
                    >
                      Filing
                    </a>
                  </>
                ) : null}
              </p>
            </li>
          ))}
        </ul>
      )}

      {view === 'month' && <MonthGrid events={events} label={label} />}

      {isAuthenticated ? (
        <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
          <h2 className="text-sm font-semibold text-white">Subscriptions and reminders</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white"
              aria-label="Subscription symbol"
            />
            <select
              value={exchange}
              onChange={(e) => setExchange(e.target.value)}
              className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="NSE">NSE</option>
              <option value="BSE">BSE</option>
            </select>
            <button
              type="button"
              onClick={() => subscribeMutation.mutate()}
              className="rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-white"
            >
              Subscribe
            </button>
          </div>
          {subscribeMutation.error && (
            <p className="mt-2 text-xs text-rose-300">
              {subscribeMutation.error instanceof Error
                ? subscribeMutation.error.message
                : 'Could not save subscription.'}
            </p>
          )}
          {subscriptions.isLoading && <p className="mt-3 text-xs text-slate-400">Loading subscriptions…</p>}
          {subscriptions.error && (
            <p className="mt-3 text-xs text-rose-300">Could not load subscriptions.</p>
          )}
          <ul className="mt-3 space-y-1 text-xs text-slate-300">
            {(subscriptions.data ?? []).map((sub) => (
              <li key={sub.id}>
                {sub.symbol} · {sub.exchange} · {sub.enabled ? 'enabled' : 'disabled'}
              </li>
            ))}
          </ul>
          <h3 className="mt-4 text-xs font-semibold text-slate-400">Reminders</h3>
          {reminders.isLoading && <p className="mt-2 text-xs text-slate-400">Loading reminders…</p>}
          <ul className="mt-2 space-y-1 text-xs text-slate-300">
            {(reminders.data ?? []).map((reminder) => (
              <li key={reminder.id}>
                Event {reminder.eventId} · {reminder.remindAt}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="text-xs text-slate-500">
          Sign in to manage event subscriptions and reminders.
        </p>
      )}
    </div>
  );
}

function MonthGrid({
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
                  {i.symbol}: {(i.title ?? '').slice(0, 60)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
