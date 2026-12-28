import { supabaseRest } from '../../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../../db/persistence.js';
import { AppError } from '../../utils/appError.js';
import type { ResearchProject, ResearchProjectStatus } from '@equitylensai/shared';
import type { ResearchProjectRow } from '../types.js';

class MemoryResearchProjectStore {
  projects = new Map<string, ResearchProject>();

  clear(): void {
    this.projects.clear();
  }
}

export const memoryResearchProjectStore = new MemoryResearchProjectStore();

function mapRowToDomain(row: ResearchProjectRow): ResearchProject {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description ?? null,
    symbol: row.symbol,
    exchange: row.exchange,
    companyName: row.company_name,
    status: row.status as ResearchProjectStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at ?? null,
  };
}

export class ResearchProjectRepository {
  async listByUser(userId: string, includeArchived = false): Promise<ResearchProject[]> {
    if (shouldUseMemoryPersistence()) {
      return Array.from(memoryResearchProjectStore.projects.values())
        .filter((p) => p.userId === userId && (includeArchived || p.status !== 'archived'))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    let query = `research_projects?user_id=eq.${encodeURIComponent(userId)}`;
    if (!includeArchived) {
      query += '&status=neq.archived';
    }
    query += '&order=updated_at.desc';

    const res = await supabaseRest<ResearchProjectRow[]>(query);
    return (res.data ?? []).map(mapRowToDomain);
  }

  async getById(id: string, userId: string): Promise<ResearchProject | null> {
    if (shouldUseMemoryPersistence()) {
      const item = memoryResearchProjectStore.projects.get(id);
      if (item && item.userId === userId) {
        return item;
      }
      return null;
    }

    const res = await supabaseRest<ResearchProjectRow[]>(
      `research_projects?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    return res.data?.[0] ? mapRowToDomain(res.data[0]) : null;
  }

  async create(project: ResearchProject): Promise<ResearchProject> {
    if (shouldUseMemoryPersistence()) {
      memoryResearchProjectStore.projects.set(project.id, project);
      return project;
    }

    const res = await supabaseRest<ResearchProjectRow[]>('research_projects', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: project.id,
        user_id: project.userId,
        title: project.title,
        description: project.description,
        symbol: project.symbol,
        exchange: project.exchange,
        company_name: project.companyName,
        status: project.status,
        created_at: project.createdAt,
        updated_at: project.updatedAt,
        archived_at: project.archivedAt ?? null,
      }),
    });

    if (!res.data?.[0]) {
      throw new AppError('PERSISTENCE_FAILED', 'Research project write was not confirmed by the database', 502);
    }
    return mapRowToDomain(res.data[0]);
  }

  async update(
    id: string,
    userId: string,
    updates: Partial<Pick<ResearchProject, 'title' | 'description' | 'status' | 'archivedAt'>>,
  ): Promise<ResearchProject | null> {
    if (shouldUseMemoryPersistence()) {
      const local = memoryResearchProjectStore.projects.get(id);
      if (!local || local.userId !== userId) {
        return null;
      }
      const updatedLocal: ResearchProject = {
        ...local,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      memoryResearchProjectStore.projects.set(id, updatedLocal);
      return updatedLocal;
    }

    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.title !== undefined) payload['title'] = updates.title;
    if (updates.description !== undefined) payload['description'] = updates.description;
    if (updates.status !== undefined) {
      payload['status'] = updates.status;
      if (updates.status === 'archived') {
        payload['archived_at'] = updates.archivedAt ?? new Date().toISOString();
      } else if (updates.archivedAt === null) {
        payload['archived_at'] = null;
      }
    }
    if (updates.archivedAt !== undefined) payload['archived_at'] = updates.archivedAt;

    const res = await supabaseRest<ResearchProjectRow[]>(
      `research_projects?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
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
      const local = memoryResearchProjectStore.projects.get(id);
      if (local && local.userId === userId) {
        memoryResearchProjectStore.projects.delete(id);
        return true;
      }
      return false;
    }

    await supabaseRest(
      `research_projects?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    );
    return true;
  }
}

export const researchProjectRepository = new ResearchProjectRepository();
