'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getProviderHealthAdmin,
  listDataQualityChecks,
  listIngestionJobs,
  triggerEodBatchJob,
  triggerStockMasterJob,
} from '@/services/api/admin';
import { ApiClientError } from '@/services/api/client';
import { RequireAuth } from '@/components/auth/RequireAuth';

function AdminConsole() {
  const queryClient = useQueryClient();
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const jobsQ = useQuery({ queryKey: ['admin-jobs'], queryFn: listIngestionJobs, retry: false });
  const qualityQ = useQuery({
    queryKey: ['admin-quality'],
    queryFn: listDataQualityChecks,
    retry: false,
  });
  const providersQ = useQuery({
    queryKey: ['admin-providers'],
    queryFn: getProviderHealthAdmin,
    retry: false,
  });

  const isForbidden = (err: unknown) => err instanceof ApiClientError && err.status === 403;
  const forbidden =
    [jobsQ, qualityQ, providersQ].some((q) => q.isError && isForbidden(q.error)) ||
    [jobsQ, qualityQ, providersQ].every((q) => q.isError);

  const runStockMaster = async () => {
    setActionMsg(null);
    try {
      const res = await triggerStockMasterJob();
      setActionMsg(`Stock master job queued: ${res.jobId}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-jobs'] });
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Job failed');
    }
  };

  const runEod = async () => {
    setActionMsg(null);
    try {
      const res = await triggerEodBatchJob();
      setActionMsg(`EOD batch queued: ${res.jobId}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-jobs'] });
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Job failed');
    }
  };

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-10">
      <AdminPageHeader
        title="Operations console"
        body="Ingestion jobs and data-quality checks. Requires authenticated API access to /admin routes."
      />

      {actionMsg && <p className="text-sm text-sky-300">{actionMsg}</p>}

      {forbidden && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/30 p-4 text-sm text-amber-100">
          Admin APIs returned forbidden or failed. You need an account with operator access; the UI
          cannot elevate privileges beyond what the API allows.
        </div>
      )}

      <section className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void runStockMaster()}
          className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-white"
        >
          Trigger stock master ingest
        </button>
        <button
          type="button"
          onClick={() => void runEod()}
          className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-200"
        >
          Trigger EOD batch
        </button>
      </section>

      <JsonSection title="Recent ingestion jobs" loading={jobsQ.isLoading} error={jobsQ.error} data={jobsQ.data} />
      <JsonSection title="Data quality" loading={qualityQ.isLoading} error={qualityQ.error} data={qualityQ.data} />
      <JsonSection title="Provider health" loading={providersQ.isLoading} error={providersQ.error} data={providersQ.data} />
    </main>
  );
}

function AdminPageHeader({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-white">{title}</h1>
      <p className="mt-1 text-sm text-slate-400">{body}</p>
    </div>
  );
}

function JsonSection({
  title,
  loading,
  error,
  data,
}: {
  title: string;
  loading: boolean;
  error: unknown;
  data: unknown;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
      <h2 className="text-sm font-semibold text-white">{title}</h2>
      {loading && <p className="mt-2 text-xs text-slate-400">Loading…</p>}
      {error != null ? (
        <p className="mt-2 text-xs text-rose-300">
          {error instanceof Error ? error.message : 'Request failed'}
        </p>
      ) : null}
      {!loading && !error && (
        <pre className="mt-2 max-h-64 overflow-auto text-[11px] text-slate-300">
          {JSON.stringify(data, null, 2)}
        </pre>
      )}
    </section>
  );
}

export default function AdminPage() {
  return (
    <RequireAuth redirectTo="/admin">
      <AdminConsole />
    </RequireAuth>
  );
}