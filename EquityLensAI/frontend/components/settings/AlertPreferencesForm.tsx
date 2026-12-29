'use client';

import { useEffect, useState } from 'react';
import { useAlertPreferences, useUpdateAlertPreferences } from '@/hooks/useNotifications';
import type { UserAlertPreferences } from '@equitylensai/shared';

export function AlertPreferencesForm() {
  const { data, isLoading, isError, refetch } = useAlertPreferences();
  const update = useUpdateAlertPreferences();
  const [draft, setDraft] = useState<Partial<UserAlertPreferences>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data) setDraft(data);
  }, [data]);

  if (isLoading) {
    return <p className="text-xs text-slate-400">Loading alert preferences…</p>;
  }

  if (isError || !data) {
    return (
      <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-200">
        Could not load alert preferences.{' '}
        <button type="button" onClick={() => void refetch()} className="underline">
          Retry
        </button>
      </div>
    );
  }

  const toggle = (key: keyof UserAlertPreferences) => {
    if (typeof draft[key] !== 'boolean') return;
    setDraft((current) => ({ ...current, [key]: !current[key] }));
    setSaved(false);
  };

  const save = async () => {
    await update.mutateAsync({
      inAppEnabled: draft.inAppEnabled ?? data.inAppEnabled,
      emailEnabled: draft.emailEnabled ?? data.emailEnabled,
      priceAlerts: draft.priceAlerts ?? data.priceAlerts,
      percentageAlerts: draft.percentageAlerts ?? data.percentageAlerts,
      volumeAlerts: draft.volumeAlerts ?? data.volumeAlerts,
      financialAlerts: draft.financialAlerts ?? data.financialAlerts,
      announcementAlerts: draft.announcementAlerts ?? data.announcementAlerts,
      newsAlerts: draft.newsAlerts ?? data.newsAlerts,
      digestFrequency: draft.digestFrequency ?? data.digestFrequency,
    });
    setSaved(true);
  };

  const boolFields: Array<{ key: keyof UserAlertPreferences; label: string; hint?: string }> = [
    { key: 'inAppEnabled', label: 'In-app notification center' },
    { key: 'emailEnabled', label: 'Email delivery', hint: 'Requires server email transport' },
    { key: 'priceAlerts', label: 'Price threshold alerts' },
    { key: 'percentageAlerts', label: 'Percentage move alerts' },
    { key: 'volumeAlerts', label: 'Volume alerts' },
    { key: 'financialAlerts', label: 'Financial metric alerts' },
    { key: 'announcementAlerts', label: 'Corporate filing alerts' },
    { key: 'newsAlerts', label: 'News alerts' },
  ];

  return (
    <div className="space-y-4">
      {boolFields.map((field) => (
        <label
          key={field.key}
          className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/5 bg-slate-950/40 p-3.5"
        >
          <div>
            <p className="text-xs font-semibold text-white">{field.label}</p>
            {field.hint && <p className="text-[11px] text-slate-500">{field.hint}</p>}
          </div>
          <input
            type="checkbox"
            checked={Boolean(draft[field.key])}
            onChange={() => toggle(field.key)}
            className="h-4 w-4 rounded border-white/20 bg-slate-900"
          />
        </label>
      ))}

      <div>
        <label className="block text-xs font-medium text-slate-300">Email digest frequency</label>
        <select
          value={draft.digestFrequency ?? data.digestFrequency}
          onChange={(e) => {
            setDraft((c) => ({
              ...c,
              digestFrequency: e.target.value as UserAlertPreferences['digestFrequency'],
            }));
            setSaved(false);
          }}
          className="mt-1.5 block w-full max-w-xs rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white"
        >
          <option value="realtime">Realtime</option>
          <option value="daily">Daily digest</option>
          <option value="off">Off</option>
        </select>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={update.isPending}
          onClick={() => void save()}
          className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          {update.isPending ? 'Saving…' : 'Save alert preferences'}
        </button>
        {saved && <span className="text-xs text-emerald-400">Saved</span>}
        {update.isError && (
          <span className="text-xs text-rose-300">
            {update.error instanceof Error ? update.error.message : 'Save failed'}
          </span>
        )}
      </div>
    </div>
  );
}