import { supabaseRest } from '../../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../../db/persistence.js';
import { AppError } from '../../utils/appError.js';
import type { ScreenerRunRecord } from '@equitylensai/shared';
import type { ScreenerRunDbRow } from '../types.js';

class MemoryScreenerRunStore {
  runs = new Map<string, ScreenerRunRecord>();

  clear(): void {
    this.runs.clear();
  }
}

export const memoryScreenerRunStore = new MemoryScreenerRunStore();

function mapRowToDomain(row: ScreenerRunDbRow): ScreenerRunRecord {
  return {
    id: row.id,
    userId: row.user_id,
    savedScreenId: row.saved_screen_id ?? null,
    definition: row.definition,
    resultCount: row.result_count,
    durationMs: row.duration_ms,
    coverage: row.coverage,
    warnings: row.warnings ?? [],
    executedAt: row.executed_at,
    calculationVersion: row.calculation_version ?? '1.0.0',
    universeVersion: row.universe_version ?? 'current',
    resultSnapshot: row.result_snapshot ?? null,
  };
}

export class ScreenerRunRepository {
  async recordRun(run: ScreenerRunRecord): Promise<ScreenerRunRecord> {
    if (shouldUseMemoryPersistence()) {
      memoryScreenerRunStore.runs.set(run.id, run);
      return run;
    }

    const res = await supabaseRest<ScreenerRunDbRow[]>('screener_runs', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: run.id,
        user_id: run.userId,
        saved_screen_id: run.savedScreenId,
        definition: run.definition,
        result_count: run.resultCount,
        duration_ms: run.durationMs,
        coverage: run.coverage,
        warnings: run.warnings,
        executed_at: run.executedAt,
        calculation_version: run.calculationVersion ?? '1.0.0',
        universe_version: run.universeVersion ?? 'current',
        result_snapshot: run.resultSnapshot ?? null,
      }),
    });
    if (!res.data?.[0]) {
      throw new AppError('PERSISTENCE_FAILED', 'Screener run write was not confirmed by the database', 502);
    }
    return mapRowToDomain(res.data[0]);
  }

  async listByUser(userId: string, limit = 50): Promise<ScreenerRunRecord[]> {
    if (shouldUseMemoryPersistence()) {
      return Array.from(memoryScreenerRunStore.runs.values())
        .filter((r) => r.userId === userId)
        .sort((a, b) => new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime())
        .slice(0, limit);
    }

    const res = await supabaseRest<ScreenerRunDbRow[]>(
      `screener_runs?user_id=eq.${encodeURIComponent(userId)}&order=executed_at.desc&limit=${Math.min(limit, 100)}`,
    );
    return (res.data ?? []).map(mapRowToDomain);
  }

  async getById(id: string, userId: string): Promise<ScreenerRunRecord | null> {
    if (shouldUseMemoryPersistence()) {
      const item = memoryScreenerRunStore.runs.get(id);
      if (item && item.userId === userId) {
        return item;
      }
      return null;
    }

    const res = await supabaseRest<ScreenerRunDbRow[]>(
      `screener_runs?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    return res.data?.[0] ? mapRowToDomain(res.data[0]) : null;
  }
}

export const screenerRunRepository = new ScreenerRunRepository();
