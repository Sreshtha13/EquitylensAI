'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { InstrumentSearch } from '@/components/market/InstrumentSearch';
import {
  createCalendarReminder,
  ingestCalendarEvents,
  listCalendarEvents,
  listCalendarReminders,
  listCalendarSubscriptions,
  upsertCalendarSubscription,
} from '@/services/api/phase5';
import type { InvestmentEventType } from '@equitylensai/shared';
import type { InstrumentSummary } from '@/types';
import type { Dispatch, SetStateAction } from 'react';

type ViewMode = 'list' | 'month';

const DEFAULT_EVENT_TYPES: InvestmentEventType[] = ['dividend', 'quarterly_results', 'earnings'];

export default function InvestmentCalendarPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [view, setView] = useState<ViewMode>('list');
  const [monthOffset, setMonthOffset] = useState(0);
  const [ingestMsg, setIngestMsg] = useState<string | null>(null);
  const [subSymbol, setSubSymbol] = useState('RELIANCE');
  const [subExchange, setSubExchange] = useState('NSE');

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

  const eventsQ = useQuery({
    queryKey: ['calendar-events', from, to],
    queryFn: () => listCalendarEvents({ from, to }),
  });

  const subsQ = useQuery({
    queryKey: ['calendar-subscriptions'],
    queryFn: listCalendarSubscriptions,
    enabled: isAuthenticated,
  });

  const remindersQ = useQuery({
    queryKey: ['calendar-reminders'],
    queryFn: listCalendarReminders,
    enabled: isAuthenticated,
  });

  if (authLoading) {
    return <div className="p-10 text-slate-400">Loading…</div>;
  }

  const events = eventsQ.data?.events ?? [];

  const ingestSymbol = async (symbol: string, exchange: string) => {
    setIngestMsg(null);
    try {
      const res = await ingestCalendarEvents(symbol, exchange);
      setIngestMsg(`Ingested ${res.ingested} events for ${symbol}.`);
      await queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
    } catch (err) {
      setIngestMsg(err instanceof Error ? err.message : 'Ingest failed');
    }
  };

  const addSubscription = async () => {
    await upsertCalendarSubscription({
      symbol: subSymbol,
      exchange: subExchange,
      eventTypes: DEFAULT_EVENT_TYPES,
      enabled: true,
    });
    await queryClient.invalidateQueries({ queryKey: ['calendar-subscriptions'] });
  };

  const remindForEvent = async (eventId: string) => {
    const remindAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await createCalendarReminder({ eventId, remindAt });
    await queryClient.invalidateQueries({ queryKey: ['calendar-reminders'] });
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-10">
      <HeaderBlock />

      {isAuthenticated && (
        <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
          <h2 className="text-sm font-semibold text-white">Subscriptions &amp; ingest</h2>
          <p className="mt-1 text-xs text-slate-400">
            Pull corporate events for a symbol or subscribe to event types.
          </p>
          <IngestSearchRow onIngest={ingestSymbol} />
          {ingestMsg && <p className="mt-2 text-xs text-sky-300">{ingestMsg}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              value={subSymbol}
              onChange={(e) => setSubSymbol(e.target.value.toUpperCase())}
              className="w-28 rounded-lg border border-white/10 bg-slate-950 px-2 py-1.5 text-xs text-white"
            />
            <input
              value={subExchange}
              onChange={(e) => setSubExchange(e.target.value.toUpperCase())}
              className="w-20 rounded-lg border border-white/10 bg-slate-950 px-2 py-1.5 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => void addSubscription()}
              className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Subscribe
            </button>
          </div>
          <ul className="mt-3 space-y-1 text-xs text-slate-300">
            {(subsQ.data ?? []).map((s) => (
              <li key={s.id}>
                {s.symbol} · {s.exchange} · {s.eventTypes.join(', ')}
              </li>
            ))}
            {subsQ.isSuccess && (subsQ.data?.length ?? 0) === 0 && <li>No subscriptions yet.</li>}
          </ul>
          {(remindersQ.data?.length ?? 0) > 0 && (
            <p className="mt-2 text-[11px] text-slate-500">
              {remindersQ.data!.length} upcoming reminders scheduled.
            </p>
          )}
        </section>
      )}

      <MonthNav label={label} view={view} setView={setView} setMonthOffset={setMonthOffset} />

      {eventsQ.isLoading && <p className="text-slate-400">Loading events…</p>}
      {eventsQ.error && (
        <p className="text-red-300">
          {eventsQ.error instanceof Error ? eventsQ.error.message : 'Failed to load calendar.'}
        </p>
      )}

      {!eventsQ.isLoading && events.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
          No events in this period. Use ingest above or browse announcements on company pages.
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
                <EventActions evt={evt} isAuthenticated={isAuthenticated} onRemind={remindForEvent} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {view === 'month' && <MonthAgenda events={events} label={label} />}

      {!isAuthenticated && (
        <p className="text-xs text-slate-500">
          <Link href="/login?redirect=/calendar" className="text-sky-400 hover:underline">
            Sign in
          </Link>{' '}
          to manage subscriptions, ingest symbols, and set reminders.
        </p>
      )}
    </div>
  );
}

function HeaderBlock() {
  return (
    <div>
      <h1 className="text-3xl font-bold text-white">Investment Calendar</h1>
      <p className="mt-1 text-sm text-slate-400">
        Corporate actions, earnings, and exchange announcements with source attribution.
      </p>
    </div>
  );
}

function IngestSearchRow({
  onIngest,
}: {
  onIngest: (symbol: string, exchange: string) => Promise<void>;
}) {
  return (
    <div className="mt-3 max-w-md">
      <InstrumentSearch
        onSelect={(item: InstrumentSummary) => void onIngest(item.symbol, item.exchange)}
      />
    </div>
  );
}

function MonthNav({
  label,
  view,
  setView,
  setMonthOffset,
}: {
  label: string;
  view: ViewMode;
  setView: (v: ViewMode) => void;
  setMonthOffset: Dispatch<SetStateAction<number>>;
}) {
  return (
    <>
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
          Agenda by date
        </button>
      </div>
      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 p-4">
        <button type="button" className="text-sm text-sky-300" onClick={() => setMonthOffset((m) => m - 1)}>
          ← Previous
        </button>
        <span className="text-sm font-semibold text-white">{label}</span>
        <button type="button" className="text-sm text-sky-300" onClick={() => setMonthOffset((m) => m + 1)}>
          Next →
        </button>
      </div>
    </>
  );
}

function EventActions({
  evt,
  isAuthenticated,
  onRemind,
}: {
  evt: { id: string; exchange: string; symbol: string };
  isAuthenticated: boolean;
  onRemind: (id: string) => Promise<void>;
}) {
  return (
    <div className="flex flex-col items-end gap-2">
      <Link
        href={`/stocks/${evt.exchange.toLowerCase()}/${evt.symbol}`}
        className="text-sm text-sky-400 hover:underline"
      >
        Company →
      </Link>
      {isAuthenticated && (
        <button
          type="button"
          onClick={() => void onRemind(evt.id)}
          className="text-[11px] text-slate-400 hover:text-white"
        >
          Remind in 24h
        </button>
      )}
    </div>
  );
}

function MonthAgenda({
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
      <p className="mb-3 text-sm text-slate-400">
        {label} — {events.length} events
      </p>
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