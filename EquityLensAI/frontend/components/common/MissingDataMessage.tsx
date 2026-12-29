'use client';

type MissingDataMessageProps = {
  title: string;
  detail: string;
};

export function MissingDataMessage({ title, detail }: MissingDataMessageProps) {
  return (
    <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-6 sm:p-8">
      <h3 className="text-lg font-bold text-white">{title}</h3>
      <p className="mt-2 text-xs leading-relaxed text-slate-400">{detail}</p>
    </div>
  );
}
