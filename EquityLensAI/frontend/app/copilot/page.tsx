'use client';

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { InstrumentSearch } from '@/components/market/InstrumentSearch';
import { AiResearchPanel, CitationChips } from '@/components/research/AiResearchPanel';
import { getFinancialAnalysis } from '@/services/api/financial';
import { getStockAnnouncements } from '@/services/api/news';
import { getSuggestedPeers } from '@/services/api/compare';
import {
  analyzeBullBear,
  analyzeQuarterly,
  createCopilotSession,
  deleteCopilotSession,
  getCopilotSession,
  getRiskSummary,
  listCopilotDocuments,
  listCopilotSessions,
  sendCopilotMessage,
  uploadCopilotDocument,
} from '@/services/api/phase4';
import type {
  CopilotEvidenceItem,
  DocumentUpload,
  RedFlagSummary,
  ResearchMessage,
  ResearchSession,
} from '@equitylensai/shared';
import type { FinancialAnalysis, InstrumentSummary } from '@/types';

function CopilotWorkspace() {
  const { isAuthenticated } = useAuth();
  const params = useSearchParams();
  const initialSymbol = params.get('symbol') ?? 'RELIANCE';
  const initialExchange = params.get('exchange') ?? 'NSE';
  const initialSession = params.get('session');

  const [symbol, setSymbol] = useState(initialSymbol);
  const [exchange, setExchange] = useState(initialExchange);
  const [sessions, setSessions] = useState<ResearchSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialSession);
  const [messages, setMessages] = useState<ResearchMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [evidence, setEvidence] = useState<CopilotEvidenceItem[]>([]);
  const [limitations, setLimitations] = useState<string[]>([]);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [risk, setRisk] = useState<RedFlagSummary | null>(null);
  const [documents, setDocuments] = useState<DocumentUpload[]>([]);
  const [analysis, setAnalysis] = useState<FinancialAnalysis | null>(null);
  const [announcements, setAnnouncements] = useState<Array<{ id: string; title: string }>>([]);
  const [peers, setPeers] = useState<Array<{ symbol: string; exchange: string }>>([]);
  const [quarterlyNote, setQuarterlyNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeId) ?? null,
    [sessions, activeId],
  );
  const evidenceByMessage = useMemo(() => {
    const latestAssistant = [...messages].reverse().find((message) => message.role === 'assistant');
    return latestAssistant?.id ?? null;
  }, [messages]);

  const refreshSessions = useCallback(async () => {
    if (!isAuthenticated) return;
    const data = await listCopilotSessions();
    setSessions(data.sessions);
  }, [isAuthenticated]);

  useEffect(() => {
    void refreshSessions().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : 'Unable to load sessions'),
    );
  }, [refreshSessions]);

  useEffect(() => {
    if (!activeId || !isAuthenticated) return;
    void getCopilotSession(activeId)
      .then((data) => {
        setMessages(data.messages);
        setEvidence(data.evidence ?? []);
        setSymbol(data.session.symbol);
        setExchange(data.session.exchange);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Unable to open session'));
  }, [activeId, isAuthenticated]);

  useEffect(() => {
    void getRiskSummary(`${exchange}:${symbol}`)
      .then(setRisk)
      .catch(() => setRisk(null));
    void getFinancialAnalysis(symbol, { exchange, period: 'annual' })
      .then(setAnalysis)
      .catch(() => setAnalysis(null));
    void getStockAnnouncements(symbol, exchange, { limit: 5 })
      .then((feed) => setAnnouncements(feed.items.map((item) => ({ id: item.id, title: item.title }))))
      .catch(() => setAnnouncements([]));
    void getSuggestedPeers(symbol, exchange)
      .then((result) => setPeers(result.peers.map((peer) => ({ symbol: peer.symbol, exchange: peer.exchange }))))
      .catch(() => setPeers([]));
    if (isAuthenticated) {
      void listCopilotDocuments()
        .then((data) => setDocuments(data.documents))
        .catch(() => setDocuments([]));
    }
  }, [symbol, exchange, isAuthenticated]);

  async function startSession() {
    setBusy(true);
    setError(null);
    try {
      const session = await createCopilotSession({ symbol, exchange });
      await refreshSessions();
      setActiveId(session.id);
      setMessages([]);
      setEvidence([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create session');
    } finally {
      setBusy(false);
    }
  }

  async function onAsk(event: FormEvent) {
    event.preventDefault();
    if (!activeId) return;
    setBusy(true);
    setError(null);
    try {
      const turn = await sendCopilotMessage(activeId, { question, symbol });
      setMessages((current) => [...current, turn.userMessage, turn.assistantMessage]);
      setEvidence(turn.evidence);
      setLimitations(turn.limitations);
      setFollowUps(turn.suggestedFollowUps);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Copilot request failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Research Copilot</h1>
        <p className="mt-1 text-sm text-slate-400">
          Multi-turn questions stay bound to one company and cite retrieved evidence. One-shot AI remains
          available without saving a session.
        </p>
      </div>

      {!isAuthenticated && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
          Sign in to save copilot sessions.{' '}
          <Link href="/login?redirect=/copilot" className="underline">
            Sign in
          </Link>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)_280px]">
        <aside className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
          <h2 className="text-sm font-semibold text-white">History</h2>
          <button
            type="button"
            disabled={!isAuthenticated || busy}
            onClick={() => void startSession()}
            className="mt-3 w-full rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            New session
          </button>
          <ul className="mt-3 space-y-2">
            {sessions.map((session) => (
              <li key={session.id}>
                <button
                  type="button"
                  onClick={() => setActiveId(session.id)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-xs ${
                    session.id === activeId ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {session.title}
                </button>
                <button
                  type="button"
                  className="mt-1 text-[10px] text-rose-300"
                  onClick={() => {
                    if (!confirm(`Delete session "${session.title}"?`)) return;
                    void deleteCopilotSession(session.id).then(() => {
                      if (activeId === session.id) setActiveId(null);
                      return refreshSessions();
                    });
                  }}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
          <InstrumentSearch
            onSelect={(instrument: InstrumentSummary) => {
              setSymbol(instrument.symbol);
              setExchange(instrument.exchange);
            }}
          />
          <p className="mt-2 text-xs text-slate-400">
            Selected company: {symbol} · {exchange}
            {activeSession ? ` · session ${activeSession.id.slice(0, 8)}` : ''}
          </p>
          <div className="mt-4 space-y-3">
            {messages.map((message) => (
              <article
                key={message.id}
                className={`rounded-xl p-3 text-sm ${
                  message.role === 'user' ? 'bg-sky-500/10 text-sky-50' : 'bg-slate-950/70 text-slate-200'
                }`}
              >
                <p className="text-[10px] uppercase tracking-wide text-slate-500">{message.role}</p>
                <p className="mt-1 whitespace-pre-wrap">{message.content}</p>
                {message.role === 'assistant' && (
                  <CitationChips
                    evidenceIds={message.evidenceIds}
                    evidence={message.id === evidenceByMessage ? evidence : evidence}
                  />
                )}
              </article>
            ))}
          </div>
          {isAuthenticated && !activeId && (
            <p className="mt-4 text-xs text-amber-200/90">
              Create or select a session to save multi-turn copilot messages.
            </p>
          )}
          {isAuthenticated ? (
            <form onSubmit={(event) => void onAsk(event)} className="mt-4 flex gap-2">
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                className="flex-1 rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
                placeholder="Ask about the selected company"
                minLength={10}
              />
              <button
                type="submit"
                disabled={!activeId || busy}
                className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Ask
              </button>
            </form>
          ) : (
            <div className="mt-4">
              <AiResearchPanel symbol={symbol} exchange={exchange} />
            </div>
          )}
          {followUps.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {followUps.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setQuestion(item)}
                  className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300"
                >
                  {item}
                </button>
              ))}
            </div>
          )}
          {error && <p className="mt-3 text-xs text-rose-300">{error}</p>}
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-white">Snapshot</h2>
            <p className="mt-2 text-xs text-slate-400">
              {analysis?.name ?? symbol} · {analysis?.currency ?? 'currency unavailable'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Latest annual period: {analysis?.latestAnnual.periodEndDate ?? 'unavailable'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Statement scope: {analysis?.statementScope ?? 'unverified'}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-white">Ratios</h2>
            <ul className="mt-3 space-y-1 text-xs text-slate-300">
              <li>Operating margin: {analysis?.profitability.operatingMargin.value ?? 'unavailable'}</li>
              <li>ROE: {analysis?.profitability.returnOnEquity.value ?? 'unavailable'}</li>
              <li>Debt to equity: {analysis?.leverage.debtToEquity.value ?? 'unavailable'}</li>
              <li>Current ratio: {analysis?.liquidity.currentRatio.value ?? 'unavailable'}</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-white">Evidence</h2>
            <ul className="mt-3 space-y-2">
              {evidence.map((item) => (
                <li key={item.id} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300">
                  <span className="font-semibold text-sky-300">{item.metric}</span>
                  <span className="ml-2">{item.value === null ? 'Unavailable' : String(item.value)}</span>
                </li>
              ))}
            </ul>
            {limitations.map((item) => (
              <p key={item} className="mt-2 text-xs text-amber-200">
                {item}
              </p>
            ))}
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-white">Announcements</h2>
            <ul className="mt-2 space-y-1 text-xs text-slate-300">
              {announcements.length === 0 && <li>Announcements unavailable.</li>}
              {announcements.map((item) => (
                <li key={item.id}>{item.title}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-white">Red flags</h2>
            <p className="mt-2 text-xs text-slate-400">
              Active: {risk?.activeCount ?? 'unavailable'} · Unavailable rules:{' '}
              {risk?.unavailableCount ?? 'unavailable'}
            </p>
            <Link href={`/risk?symbol=${symbol}&exchange=${exchange}`} className="mt-2 inline-block text-xs text-sky-300">
              Open risk page
            </Link>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-white">Peers</h2>
            <ul className="mt-2 space-y-1 text-xs text-slate-300">
              {peers.length === 0 && <li>Peer discovery unavailable.</li>}
              {peers.map((peer) => (
                <li key={`${peer.exchange}:${peer.symbol}`}>
                  {peer.symbol} · {peer.exchange}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-white">Structured analysis</h2>
            <button
              type="button"
              disabled={!isAuthenticated}
              onClick={() =>
                void analyzeBullBear(symbol, exchange)
                  .then((data) =>
                    setQuarterlyNote(
                      typeof data.summary === 'string'
                        ? data.summary
                        : JSON.stringify(data).slice(0, 500),
                    ),
                  )
                  .catch((err: unknown) =>
                    setQuarterlyNote(err instanceof Error ? err.message : 'Bull/bear unavailable'),
                  )
              }
              className="mt-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-50"
            >
              Bull / bear synthesis
            </button>
            <h2 className="mt-4 text-sm font-semibold text-white">Quarterly</h2>
            <button
              type="button"
              disabled={!isAuthenticated}
              onClick={() =>
                void analyzeQuarterly(symbol, exchange)
                  .then((data) =>
                    setQuarterlyNote(
                      typeof data.explanation === 'string'
                        ? data.explanation
                        : String(data.explanationStatus ?? 'Quarterly tables loaded.'),
                    ),
                  )
                  .catch((err: unknown) =>
                    setQuarterlyNote(err instanceof Error ? err.message : 'Quarterly analysis unavailable'),
                  )
              }
              className="mt-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-50"
            >
              Load quarterly analysis
            </button>
            {quarterlyNote && <p className="mt-2 text-xs text-slate-300">{quarterlyNote}</p>}
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-white">Documents</h2>
            {isAuthenticated && (
              <input
                type="file"
                accept="application/pdf"
                className="mt-2 text-xs text-slate-300"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  void uploadCopilotDocument(file, symbol, exchange).then(() =>
                    listCopilotDocuments().then((data) => setDocuments(data.documents)),
                  );
                }}
              />
            )}
            <ul className="mt-2 space-y-1 text-xs text-slate-300">
              {documents.map((doc) => (
                <li key={doc.id}>{doc.originalFilename}</li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default function CopilotPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-400">Loading copilot…</div>}>
      <CopilotWorkspace />
    </Suspense>
  );
}
