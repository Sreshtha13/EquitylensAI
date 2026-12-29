'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { listScreenerRuns } from '@/services/api/screener';
import type { ScreenerRunRecord } from '@equitylensai/shared';
import { RequireAuth } from '@/components/auth/RequireAuth';

function RunsList() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['screener-runs'],
    queryFn: () => listScreenerRuns(100),
  });

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Screener run history</h1>
          <p className="mt-1 text-sm text-slate-400">Recent executions stored on the server.</p>
        </div>
        <Link href="/screener" className="text-sm text-sky-400 hover:underline">
          ← Back to screener
        </Link>
      </div>

      {isLoading && <p className="text-slate-400">Loading run history…</p>}
      {isError && (
        <div className="rounded-xl border border-rose-500/20 p-4 text-sm text-rose-200">
          {(error as Error).message}{' '}
          <button type="button" onClick={() => void refetch()} className="underline">
            Retry
          </button>
        </div>
      )}

      <ul className="space-y-3">
        {(data ?? []).map((run) => (
          <li key={run.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
            <RunRow run={run} />
          </li>
        ))}
        {!isLoading && (data?.length ?? 0) === 0 && (
          <li className="text-center text-sm text-slate-400">No saved runs yet. Run a screen first.</li>
        )}
      </ul>
    </main>
  );
}

function RunRow({ run }: { run: ScreenerRunRecord }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-white">
        {run.resultCount} matches · {run.durationMs}ms ·{' '}
        {new Date(run.executedAt).toLocaleString()}
      </p>
      <Link href="/screener" className="text-xs text-sky-400 hover:underline">
        Open screener
      </Link>
    </div>
  );
}

export default function ScreenerRunsPage() {
  return (
    <RequireAuth redirectTo="/screener/runs">
      <RunsList />
    </RequireAuth>
  );
}