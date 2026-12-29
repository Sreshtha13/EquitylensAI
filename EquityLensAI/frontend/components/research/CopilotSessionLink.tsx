'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { createCopilotSession, listCopilotSessions } from '@/services/api/phase4';

export function CopilotSessionLink({ symbol, exchange }: { symbol: string; exchange: string }) {
  const { isAuthenticated } = useAuth();
  const [href, setHref] = useState(`/copilot?symbol=${symbol}&exchange=${exchange}`);
  const [label, setLabel] = useState('Open copilot session');

  useEffect(() => {
    if (!isAuthenticated) return;
    void listCopilotSessions()
      .then((data) => {
        const existing = data.sessions.find(
          (session) => session.symbol === symbol && session.exchange === exchange,
        );
        if (existing) {
          setHref(`/copilot?symbol=${symbol}&exchange=${exchange}&session=${existing.id}`);
          setLabel('Continue copilot session');
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated, symbol, exchange]);

  async function startIfNeeded() {
    if (!isAuthenticated) return;
    const sessions = await listCopilotSessions();
    const existing = sessions.sessions.find(
      (session) => session.symbol === symbol && session.exchange === exchange,
    );
    if (existing) {
      setHref(`/copilot?symbol=${symbol}&exchange=${exchange}&session=${existing.id}`);
      return;
    }
    const created = await createCopilotSession({ symbol, exchange });
    setHref(`/copilot?symbol=${symbol}&exchange=${exchange}&session=${created.id}`);
  }

  return (
    <Link
      href={href}
      onClick={() => {
        void startIfNeeded().catch(() => undefined);
      }}
      className="rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-white"
    >
      {isAuthenticated ? label : 'Open copilot'}
    </Link>
  );
}
