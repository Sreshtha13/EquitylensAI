import { supabaseRest } from '../../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../../db/persistence.js';
import { AppError } from '../../utils/appError.js';
import type { ResearchNote, NoteTag } from '@equitylensai/shared';
import type { ResearchNoteRow } from '../types.js';

class MemoryResearchNoteStore {
  notes = new Map<string, ResearchNote>();

  clear(): void {
    this.notes.clear();
  }
}

export const memoryResearchNoteStore = new MemoryResearchNoteStore();

function mapRowToDomain(row: ResearchNoteRow): ResearchNote {
  return {
    id: row.id,
    researchProjectId: row.research_project_id,
    reportId: row.report_id ?? null,
    sectionId: row.section_id ?? null,
    userId: row.user_id,
    tag: row.tag as NoteTag,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class ResearchNoteRepository {
  async listByProject(projectId: string, userId: string): Promise<ResearchNote[]> {
    if (shouldUseMemoryPersistence()) {
      return Array.from(memoryResearchNoteStore.notes.values())
        .filter((n) => n.researchProjectId === projectId && n.userId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    const res = await supabaseRest<ResearchNoteRow[]>(
      `research_notes?research_project_id=eq.${encodeURIComponent(projectId)}&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc`,
    );
    return (res.data ?? []).map(mapRowToDomain);
  }

  async getById(id: string, userId: string): Promise<ResearchNote | null> {
    if (shouldUseMemoryPersistence()) {
      const item = memoryResearchNoteStore.notes.get(id);
      if (item && item.userId === userId) {
        return item;
      }
      return null;
    }

    const res = await supabaseRest<ResearchNoteRow[]>(
      `research_notes?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    return res.data?.[0] ? mapRowToDomain(res.data[0]) : null;
  }

  async create(note: ResearchNote): Promise<ResearchNote> {
    if (shouldUseMemoryPersistence()) {
      memoryResearchNoteStore.notes.set(note.id, note);
      return note;
    }

    const res = await supabaseRest<ResearchNoteRow[]>('research_notes', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: note.id,
        research_project_id: note.researchProjectId,
        report_id: note.reportId ?? null,
        section_id: note.sectionId ?? null,
        user_id: note.userId,
        tag: note.tag,
        content: note.content,
        created_at: note.createdAt,
        updated_at: note.updatedAt,
      }),
    });
    if (!res.data?.[0]) {
      throw new AppError('PERSISTENCE_FAILED', 'Research note write was not confirmed by the database', 502);
    }
    return mapRowToDomain(res.data[0]);
  }

  async update(
    id: string,
    userId: string,
    updates: Partial<Pick<ResearchNote, 'tag' | 'content'>>,
  ): Promise<ResearchNote | null> {
    if (shouldUseMemoryPersistence()) {
      const local = memoryResearchNoteStore.notes.get(id);
      if (!local || local.userId !== userId) {
        return null;
      }
      const updatedLocal: ResearchNote = {
        ...local,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      memoryResearchNoteStore.notes.set(id, updatedLocal);
      return updatedLocal;
    }

    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.tag !== undefined) payload['tag'] = updates.tag;
    if (updates.content !== undefined) payload['content'] = updates.content;

    const res = await supabaseRest<ResearchNoteRow[]>(
      `research_notes?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload),
      },
    );
    return res.data?.[0] ? mapRowToDomain(res.data[0]) : null;
  }

  async delete(id: string, userId: string): Promise<boolean> {
    if (shouldUseMemoryPersistence()) {
      const local = memoryResearchNoteStore.notes.get(id);
      if (local && local.userId === userId) {
        memoryResearchNoteStore.notes.delete(id);
        return true;
      }
      return false;
    }

    await supabaseRest(
      `research_notes?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    );
    return true;
  }
}

export const researchNoteRepository = new ResearchNoteRepository();
