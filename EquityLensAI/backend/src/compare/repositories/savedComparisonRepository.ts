import { supabaseRest } from '../../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../../db/persistence.js';
import { AppError } from '../../utils/appError.js';
import type { SavedComparison, SupportedPeriod } from '@equitylensai/shared';
import type { SavedComparisonRow } from '../types.js';

class MemorySavedComparisonStore {
  comparisons = new Map<string, SavedComparison>();

  clear(): void {
    this.comparisons.clear();
  }
}

export const memorySavedComparisonStore = new MemorySavedComparisonStore();

function mapRowToDomain(row: SavedComparisonRow): SavedComparison {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description ?? null,
    symbols: row.symbols,
    metrics: row.metrics ?? undefined,
    period: row.period as SupportedPeriod | 'quarterly',
    scope: row.scope as 'consolidated' | 'standalone',
    schemaVersion: 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SavedComparisonRepository {
  async listByUser(userId: string): Promise<SavedComparison[]> {
    if (shouldUseMemoryPersistence()) {
      return Array.from(memorySavedComparisonStore.comparisons.values())
        .filter((s) => s.userId === userId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    const res = await supabaseRest<SavedComparisonRow[]>(
      `saved_comparisons?user_id=eq.${encodeURIComponent(userId)}&order=updated_at.desc`,
    );
    return (res.data ?? []).map(mapRowToDomain);
  }

  async getById(id: string, userId: string): Promise<SavedComparison | null> {
    if (shouldUseMemoryPersistence()) {
      const item = memorySavedComparisonStore.comparisons.get(id);
      if (item && item.userId === userId) {
        return item;
      }
      return null;
    }

    const res = await supabaseRest<SavedComparisonRow[]>(
      `saved_comparisons?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    return res.data?.[0] ? mapRowToDomain(res.data[0]) : null;
  }

  async create(comparison: SavedComparison): Promise<SavedComparison> {
    if (shouldUseMemoryPersistence()) {
      memorySavedComparisonStore.comparisons.set(comparison.id, comparison);
      return comparison;
    }

    const res = await supabaseRest<SavedComparisonRow[]>('saved_comparisons', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: comparison.id,
        user_id: comparison.userId,
        name: comparison.name,
        description: comparison.description,
        symbols: comparison.symbols,
        metrics: comparison.metrics ?? null,
        period: comparison.period,
        scope: comparison.scope,
        schema_version: 1,
        created_at: comparison.createdAt,
        updated_at: comparison.updatedAt,
      }),
    });

    if (!res.data?.[0]) {
      throw new AppError('PERSISTENCE_FAILED', 'Saved comparison write was not confirmed by the database', 502);
    }
    return mapRowToDomain(res.data[0]);
  }

  async update(
    id: string,
    userId: string,
    updates: Partial<Pick<SavedComparison, 'name' | 'description' | 'symbols' | 'metrics' | 'period' | 'scope'>>,
  ): Promise<SavedComparison | null> {
    if (shouldUseMemoryPersistence()) {
      const local = memorySavedComparisonStore.comparisons.get(id);
      if (!local || local.userId !== userId) {
        return null;
      }
      const updatedLocal: SavedComparison = {
        ...local,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      memorySavedComparisonStore.comparisons.set(id, updatedLocal);
      return updatedLocal;
    }

    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.name !== undefined) payload['name'] = updates.name;
    if (updates.description !== undefined) payload['description'] = updates.description;
    if (updates.symbols !== undefined) payload['symbols'] = updates.symbols;
    if (updates.metrics !== undefined) payload['metrics'] = updates.metrics;
    if (updates.period !== undefined) payload['period'] = updates.period;
    if (updates.scope !== undefined) payload['scope'] = updates.scope;

    const res = await supabaseRest<SavedComparisonRow[]>(
      `saved_comparisons?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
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
      const local = memorySavedComparisonStore.comparisons.get(id);
      if (local && local.userId === userId) {
        memorySavedComparisonStore.comparisons.delete(id);
        return true;
      }
      return false;
    }

    await supabaseRest(
      `saved_comparisons?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    );
    return true;
  }
}

export const savedComparisonRepository = new SavedComparisonRepository();
