'use client';

type SourcePeriodChipProps = {
  source?: string | null | undefined;
  period?: string | null | undefined;
  retrievedAt?: string | null | undefined;
  stale?: boolean | undefined;
};

export function SourcePeriodChip({ source, period, retrievedAt, stale }: SourcePeriodChipProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
      {source && (
        <span className="rounded-full border border-white/10 bg-slate-950/60 px-2 py-0.5">
          Source: {source}
        </span>
      )}
      {period && (
        <span className="rounded-full border border-white/10 bg-slate-950/60 px-2 py-0.5">
          Period: {period}
        </span>
      )}
      {retrievedAt && (
        <span className="rounded-full border border-white/10 bg-slate-950/60 px-2 py-0.5">
          Retrieved: {new Date(retrievedAt).toLocaleString()}
        </span>
      )}
      {stale && (
        <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-amber-300">
          Stale
        </span>
      )}
    </div>
  );
}
