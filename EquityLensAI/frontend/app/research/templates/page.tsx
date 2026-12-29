'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useResearchTemplates } from '@/hooks/useResearch';
import { CreateProjectModal } from '@/components/research/CreateProjectModal';

export default function ResearchTemplatesPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: templatesData, isLoading, isError, error, refetch } = useResearchTemplates();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | undefined>(undefined);

  const templates = templatesData?.templates || [];

  const openTemplate = (templateId: string) => {
    if (!isAuthenticated) {
      router.push('/login?redirect=/research/templates');
      return;
    }
    setSelectedTemplateId(templateId);
    setIsModalOpen(true);
  };

  if (authLoading) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
        <div className="h-64 animate-pulse rounded-3xl border border-white/10 bg-slate-900/60" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-white">Sign in to view report templates</h1>
        <p className="mt-2 text-sm text-slate-400">
          Research templates are available after authentication because they create private workspaces.
        </p>
        <Link
          href="/login?redirect=/research/templates"
          className="mt-6 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 transition"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/20 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            Phase 13 Report Templates
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Institutional Report Templates
          </h1>
          <p className="mt-2 text-sm text-slate-400 max-w-2xl leading-relaxed">
            Standardized financial research frameworks configured with deterministic metrics, verified filings, peer benchmarks, and Gemini AI narrative grounding.
          </p>
        </div>

        <Link
          href="/research"
          className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:border-sky-500/30 hover:bg-slate-800 hover:text-white"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <span>Back to Research Workbench</span>
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-3xl border border-white/10 bg-slate-900/60 p-6" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-950/20 p-6 text-sm text-rose-300">
          <p>{error instanceof Error ? error.message : 'Could not load research templates.'}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 rounded-lg border border-rose-400/30 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/10"
          >
            Retry
          </button>
        </div>
      ) : templates.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
          No report templates are currently available.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-3xl border border-white/10 bg-slate-900/70 p-6 shadow-xl backdrop-blur-xl transition hover:border-sky-500/30 hover:bg-slate-900/90"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-white">{tpl.name}</h3>
                  <span className="rounded-lg border border-sky-500/20 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-bold text-sky-400 uppercase tracking-wider">
                    {tpl.defaultSections.length} Sections
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                  {tpl.description}
                </p>

                <div className="mt-4 border-t border-white/5 pt-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                    Default Sections
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {tpl.defaultSections.map((sec) => (
                      <span
                        key={sec.sectionType}
                        className="rounded-lg border border-white/10 bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-300"
                      >
                        {sec.title}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/5 pt-4">
                <span className="text-[11px] text-slate-500">
                  Version 1.0 • Grounded Provenance
                </span>
                <button
                  onClick={() => openTemplate(tpl.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-1.5 text-xs font-bold text-sky-300 transition hover:border-sky-500/50 hover:bg-sky-500/20"
                >
                  <span>Use Template</span>
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CreateProjectModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialTemplateId={selectedTemplateId}
      />
    </div>
  );
}
