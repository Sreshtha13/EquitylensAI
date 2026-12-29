import crypto from 'node:crypto';
import type { CopilotIntent, ResearchMessage, ResearchSession } from '@equitylensai/shared';
import { supabaseRest } from '../../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../../db/persistence.js';
import type { CopilotEvidenceItem } from '@equitylensai/shared';
import type { CopilotMessageRow, CopilotSessionRow } from './types.js';

class MemoryCopilotStore {
  sessions = new Map<string, ResearchSession>();
  messages = new Map<string, ResearchMessage[]>();
  evidence = new Map<string, CopilotEvidenceItem[]>();
  usage: Array<Record<string, unknown>> = [];

  clear(): void {
    this.sessions.clear();
    this.messages.clear();
    this.evidence.clear();
    this.usage = [];
  }
}

export const memoryCopilotStore = new MemoryCopilotStore();

function mapSession(row: CopilotSessionRow): ResearchSession {
  return {
    id: row.id,
    userId: row.user_id,
    symbol: row.symbol,
    exchange: row.exchange,
    title: row.title,
    researchProjectId: row.research_project_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessage(row: CopilotMessageRow): ResearchMessage {
  return {
    id: row.id,
    sessionId: row.session_id,
    userId: row.user_id,
    role: row.role,
    content: row.content,
    intent: (row.intent as CopilotIntent | null) ?? null,
    model: row.model,
    modelVersion: row.model_version,
    evidenceIds: Array.isArray(row.evidence_ids) ? row.evidence_ids : [],
    createdAt: row.created_at,
  };
}

export class CopilotRepository {
  async listSessions(userId: string, limit = 20, offset = 0): Promise<ResearchSession[]> {
    if (shouldUseMemoryPersistence()) {
      return Array.from(memoryCopilotStore.sessions.values())
        .filter((session) => session.userId === userId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(offset, offset + limit);
    }
    const res = await supabaseRest<CopilotSessionRow[]>(
      `research_sessions?user_id=eq.${encodeURIComponent(userId)}&order=updated_at.desc&limit=${limit}&offset=${offset}`,
    );
    return (res.data ?? []).map(mapSession);
  }

  async getSession(id: string, userId: string): Promise<ResearchSession | null> {
    if (shouldUseMemoryPersistence()) {
      const session = memoryCopilotStore.sessions.get(id);
      return session && session.userId === userId ? session : null;
    }
    const res = await supabaseRest<CopilotSessionRow[]>(
      `research_sessions?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    return res.data?.[0] ? mapSession(res.data[0]) : null;
  }

  async createSession(session: ResearchSession): Promise<ResearchSession> {
    if (shouldUseMemoryPersistence()) {
      memoryCopilotStore.sessions.set(session.id, session);
      memoryCopilotStore.messages.set(session.id, []);
      return session;
    }
    const res = await supabaseRest<CopilotSessionRow[]>('research_sessions', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: session.id,
        user_id: session.userId,
        symbol: session.symbol,
        exchange: session.exchange,
        title: session.title,
        research_project_id: session.researchProjectId,
        created_at: session.createdAt,
        updated_at: session.updatedAt,
      }),
    });
    return res.data?.[0] ? mapSession(res.data[0]) : session;
  }

  async touchSession(id: string, userId: string): Promise<void> {
    const now = new Date().toISOString();
    if (shouldUseMemoryPersistence()) {
      const session = memoryCopilotStore.sessions.get(id);
      if (session && session.userId === userId) {
        memoryCopilotStore.sessions.set(id, { ...session, updatedAt: now });
      }
      return;
    }
    await supabaseRest(
      `research_sessions?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ updated_at: now }),
      },
    );
  }

  async deleteSession(id: string, userId: string): Promise<boolean> {
    if (shouldUseMemoryPersistence()) {
      const session = memoryCopilotStore.sessions.get(id);
      if (!session || session.userId !== userId) return false;
      memoryCopilotStore.sessions.delete(id);
      memoryCopilotStore.messages.delete(id);
      return true;
    }
    const existing = await this.getSession(id, userId);
    if (!existing) return false;
    await supabaseRest(
      `research_sessions?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    );
    return true;
  }

  async listSessionEvidence(sessionId: string, userId: string): Promise<CopilotEvidenceItem[]> {
    if (shouldUseMemoryPersistence()) {
      const session = memoryCopilotStore.sessions.get(sessionId);
      if (!session || session.userId !== userId) return [];
      const messages = memoryCopilotStore.messages.get(sessionId) ?? [];
      const lastAssistant = [...messages].reverse().find((message) => message.role === 'assistant');
      return lastAssistant ? (memoryCopilotStore.evidence.get(lastAssistant.id) ?? []) : [];
    }
    const messages = await this.listMessages(sessionId, userId, 100);
    const lastAssistant = [...messages].reverse().find((message) => message.role === 'assistant');
    if (!lastAssistant) return [];
    const res = await supabaseRest<Array<{ payload: CopilotEvidenceItem }>>(
      `research_evidence?message_id=eq.${encodeURIComponent(lastAssistant.id)}&user_id=eq.${encodeURIComponent(userId)}&order=created_at.asc`,
    );
    return (res.data ?? []).map((row) => row.payload);
  }

  async listMessages(sessionId: string, userId: string, limit = 50): Promise<ResearchMessage[]> {
    if (shouldUseMemoryPersistence()) {
      const session = memoryCopilotStore.sessions.get(sessionId);
      if (!session || session.userId !== userId) return [];
      return (memoryCopilotStore.messages.get(sessionId) ?? []).slice(-limit);
    }
    const res = await supabaseRest<CopilotMessageRow[]>(
      `research_messages?session_id=eq.${encodeURIComponent(sessionId)}&user_id=eq.${encodeURIComponent(userId)}&order=created_at.asc&limit=${limit}`,
    );
    return (res.data ?? []).map(mapMessage);
  }

  async appendMessage(
    message: ResearchMessage,
    extras: {
      prompt?: string | null;
      tokenUsage?: Record<string, unknown> | null;
      evidence?: CopilotEvidenceItem[];
    } = {},
  ): Promise<ResearchMessage> {
    if (shouldUseMemoryPersistence()) {
      const list = memoryCopilotStore.messages.get(message.sessionId) ?? [];
      list.push(message);
      memoryCopilotStore.messages.set(message.sessionId, list);
      if (extras.evidence) {
        memoryCopilotStore.evidence.set(message.id, extras.evidence);
      }
      return message;
    }

    await supabaseRest('research_messages', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: message.id,
        session_id: message.sessionId,
        user_id: message.userId,
        role: message.role,
        content: message.content,
        intent: message.intent,
        model: message.model,
        model_version: message.modelVersion,
        prompt: extras.prompt ?? null,
        token_usage: extras.tokenUsage ?? null,
        evidence_ids: message.evidenceIds,
        created_at: message.createdAt,
      }),
    });

    if (extras.evidence?.length) {
      await supabaseRest('research_evidence', {
        method: 'POST',
        body: JSON.stringify(
          extras.evidence.map((item) => ({
            id: crypto.randomUUID(),
            session_id: message.sessionId,
            message_id: message.id,
            user_id: message.userId,
            evidence_key: item.id,
            evidence_type: item.type,
            metric: item.metric,
            value: item.value,
            unit: item.unit,
            period: item.period,
            source: item.source,
            payload: item,
          })),
        ),
      });
    }

    return message;
  }

  async logUsage(entry: Record<string, unknown>): Promise<void> {
    if (shouldUseMemoryPersistence()) {
      memoryCopilotStore.usage.push(entry);
      return;
    }
    await supabaseRest('ai_usage_logs', {
      method: 'POST',
      body: JSON.stringify(entry),
    });
  }
}

export const copilotRepository = new CopilotRepository();
