import { supabaseRest } from '../../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../../db/persistence.js';
import { AppError } from '../../utils/appError.js';
import type { SavedScreen } from '@equitylensai/shared';
import type { SavedScreenDbRow } from '../types.js';

class MemorySavedScreenStore {
  screens = new Map<string, SavedScreen>();

  clear(): void {
    this.screens.clear();
  }
}

export const memorySavedScreenStore = new MemorySavedScreenStore();

function mapRowToDomain(row: SavedScreenDbRow): SavedScreen {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description ?? null,
    definition: row.definition,
    lastRunAt: row.last_run_at ?? null,
    lastResultCount: row.last_result_count ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SavedScreenRepository {
  async listByUser(userId: string): Promise<SavedScreen[]> {
    if (shouldUseMemoryPersistence()) {
      return Array.from(memorySavedScreenStore.screens.values())
        .filter((s) => s.userId === userId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    const res = await supabaseRest<SavedScreenDbRow[]>(
      `saved_screens?user_id=eq.${encodeURIComponent(userId)}&order=updated_at.desc`,
    );
    return (res.data ?? []).map(mapRowToDomain);
  }

  async getById(id: string, userId: string): Promise<SavedScreen | null> {
    if (shouldUseMemoryPersistence()) {
      const item = memorySavedScreenStore.screens.get(id);
      if (item && item.userId === userId) {
        return item;
      }
      return null;
    }

    const res = await supabaseRest<SavedScreenDbRow[]>(
      `saved_screens?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    return res.data?.[0] ? mapRowToDomain(res.data[0]) : null;
  }

  async create(screen: SavedScreen): Promise<SavedScreen> {
    if (shouldUseMemoryPersistence()) {
      memorySavedScreenStore.screens.set(screen.id, screen);
      return screen;
    }

    const res = await supabaseRest<SavedScreenDbRow[]>('saved_screens', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: screen.id,
        user_id: screen.userId,
        name: screen.name,
        description: screen.description,
        definition: screen.definition,
        last_run_at: screen.lastRunAt,
        last_result_count: screen.lastResultCount,
        created_at: screen.createdAt,
        updated_at: screen.updatedAt,
      }),
    });
    if (!res.data?.[0]) {
      throw new AppError('PERSISTENCE_FAILED', 'Saved screen write was not confirmed by the database', 502);
    }
    return mapRowToDomain(res.data[0]);
  }

  async update(
    id: string,
    userId: string,
    patch: Partial<SavedScreen>,
  ): Promise<SavedScreen | null> {
    if (shouldUseMemoryPersistence()) {
      const existing = memorySavedScreenStore.screens.get(id);
      if (!existing || existing.userId !== userId) {
        return null;
      }
      const updated: SavedScreen = {
        ...existing,
        ...patch,
        updatedAt: patch.updatedAt ?? new Date().toISOString(),
      };
      memorySavedScreenStore.screens.set(id, updated);
      return updated;
    }

    const updateBody: Record<string, unknown> = {
      updated_at: patch.updatedAt ?? new Date().toISOString(),
    };
    if (patch.name !== undefined) updateBody.name = patch.name;
    if (patch.description !== undefined) updateBody.description = patch.description;
    if (patch.definition !== undefined) updateBody.definition = patch.definition;
    if (patch.lastRunAt !== undefined) updateBody.last_run_at = patch.lastRunAt;
    if (patch.lastResultCount !== undefined) updateBody.last_result_count = patch.lastResultCount;

    const res = await supabaseRest<SavedScreenDbRow[]>(
      `saved_screens?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(updateBody),
      },
    );
    return res.data?.[0] ? mapRowToDomain(res.data[0]) : null;
  }

  async delete(id: string, userId: string): Promise<boolean> {
    if (shouldUseMemoryPersistence()) {
      const existing = memorySavedScreenStore.screens.get(id);
      if (existing && existing.userId === userId) {
        memorySavedScreenStore.screens.delete(id);
        return true;
      }
      return false;
    }

    await supabaseRest<null>(
      `saved_screens?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    );
    return true;
  }
}

export const savedScreenRepository = new SavedScreenRepository();
