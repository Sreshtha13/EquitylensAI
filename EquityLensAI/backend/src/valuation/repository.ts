import crypto from 'node:crypto';
import type { ValuationMethod, ValuationModel } from '@equitylensai/shared';
import { supabaseRest } from '../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../db/persistence.js';

type ModelRow = {
  id: string;
  user_id: string;
  symbol: string;
  exchange: string;
  name: string;
  method: ValuationMethod;
  engine_version: string;
  created_at: string;
  updated_at: string;
};

type StoredModel = ValuationModel & {
  assumptions: Record<string, unknown>;
  scenarios: Record<string, unknown>;
  snapshot: Record<string, unknown> | null;
  result: Record<string, unknown> | null;
};

class MemoryValuationStore {
  models = new Map<string, StoredModel>();
  clear(): void {
    this.models.clear();
  }
}

export const memoryValuationStore = new MemoryValuationStore();

function mapModel(row: ModelRow): ValuationModel {
  return {
    id: row.id,
    userId: row.user_id,
    symbol: row.symbol,
    exchange: row.exchange,
    name: row.name,
    method: row.method,
    engineVersion: row.engine_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class ValuationRepository {
  async listByUser(userId: string): Promise<ValuationModel[]> {
    if (shouldUseMemoryPersistence()) {
      return Array.from(memoryValuationStore.models.values())
        .filter((model) => model.userId === userId)
        .map(({ assumptions: _a, scenarios: _s, snapshot: _n, result: _r, ...model }) => model);
    }
    const res = await supabaseRest<ModelRow[]>(
      `valuation_models?user_id=eq.${encodeURIComponent(userId)}&order=updated_at.desc`,
    );
    return (res.data ?? []).map(mapModel);
  }

  async get(id: string, userId: string): Promise<StoredModel | null> {
    if (shouldUseMemoryPersistence()) {
      const model = memoryValuationStore.models.get(id);
      return model && model.userId === userId ? model : null;
    }
    const res = await supabaseRest<ModelRow[]>(
      `valuation_models?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    if (!res.data?.[0]) return null;
    const model = mapModel(res.data[0]);
    const assumptionsRes = await supabaseRest<Array<{ assumptions: Record<string, unknown> }>>(
      `valuation_assumptions?model_id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&scenario_key=eq.base&limit=1`,
    );
    const scenariosRes = await supabaseRest<
      Array<{ scenario_key: string; assumptions: Record<string, unknown>; result: Record<string, unknown> | null }>
    >(
      `valuation_scenarios?model_id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
    );
    const snapshotRes = await supabaseRest<Array<{ snapshot: Record<string, unknown> }>>(
      `valuation_input_snapshots?model_id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1`,
    );
    const resultRes = await supabaseRest<Array<{ result: Record<string, unknown> }>>(
      `valuation_results?model_id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1`,
    );
    const scenarios: Record<string, unknown> = {};
    for (const row of scenariosRes.data ?? []) {
      scenarios[row.scenario_key] = {
        ...row.assumptions,
        result: row.result,
      };
    }
    return {
      ...model,
      assumptions: assumptionsRes.data?.[0]?.assumptions ?? {},
      scenarios,
      snapshot: snapshotRes.data?.[0]?.snapshot ?? null,
      result: resultRes.data?.[0]?.result ?? null,
    };
  }

  async save(model: StoredModel): Promise<StoredModel> {
    if (shouldUseMemoryPersistence()) {
      memoryValuationStore.models.set(model.id, model);
      return model;
    }
    const existing = await this.get(model.id, model.userId);
    if (!existing) {
      await supabaseRest('valuation_models', {
        method: 'POST',
        body: JSON.stringify({
          id: model.id,
          user_id: model.userId,
          symbol: model.symbol,
          exchange: model.exchange,
          name: model.name,
          method: model.method,
          engine_version: model.engineVersion,
          created_at: model.createdAt,
          updated_at: model.updatedAt,
        }),
      });
    } else {
      await supabaseRest(
        `valuation_models?id=eq.${encodeURIComponent(model.id)}&user_id=eq.${encodeURIComponent(model.userId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            name: model.name,
            method: model.method,
            updated_at: model.updatedAt,
          }),
        },
      );
    }
    await this.persistAssumptions(model);
    await this.persistScenarios(model);
    return model;
  }

  async persistAssumptions(model: StoredModel): Promise<void> {
    if (shouldUseMemoryPersistence()) {
      memoryValuationStore.models.set(model.id, model);
      return;
    }
    const existing = await supabaseRest<Array<{ id: string }>>(
      `valuation_assumptions?model_id=eq.${encodeURIComponent(model.id)}&user_id=eq.${encodeURIComponent(model.userId)}&scenario_key=eq.base&limit=1`,
    );
    if (existing.data?.[0]) {
      await supabaseRest(
        `valuation_assumptions?id=eq.${encodeURIComponent(existing.data[0].id)}&user_id=eq.${encodeURIComponent(model.userId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            assumptions: model.assumptions,
            source: typeof model.assumptions.source === 'string' ? model.assumptions.source : 'user-edited',
            updated_at: model.updatedAt,
          }),
        },
      );
      return;
    }
    await supabaseRest('valuation_assumptions', {
      method: 'POST',
      body: JSON.stringify({
        id: crypto.randomUUID(),
        model_id: model.id,
        user_id: model.userId,
        scenario_key: 'base',
        source: typeof model.assumptions.source === 'string' ? model.assumptions.source : 'system-suggested',
        assumptions: model.assumptions,
        updated_at: model.updatedAt,
      }),
    });
  }

  async persistScenarios(model: StoredModel): Promise<void> {
    if (shouldUseMemoryPersistence()) {
      memoryValuationStore.models.set(model.id, model);
      return;
    }
    for (const key of ['bull', 'base', 'bear']) {
      const assumptions = (model.scenarios[key] ?? {}) as Record<string, unknown>;
      const existing = await supabaseRest<Array<{ id: string }>>(
        `valuation_scenarios?model_id=eq.${encodeURIComponent(model.id)}&user_id=eq.${encodeURIComponent(model.userId)}&scenario_key=eq.${key}&limit=1`,
      );
      const body = {
        label: key,
        assumptions,
        result: assumptions.result ?? null,
        updated_at: model.updatedAt,
      };
      if (existing.data?.[0]) {
        await supabaseRest(
          `valuation_scenarios?id=eq.${encodeURIComponent(existing.data[0].id)}&user_id=eq.${encodeURIComponent(model.userId)}`,
          { method: 'PATCH', body: JSON.stringify(body) },
        );
      } else {
        await supabaseRest('valuation_scenarios', {
          method: 'POST',
          body: JSON.stringify({
            id: crypto.randomUUID(),
            model_id: model.id,
            user_id: model.userId,
            scenario_key: key,
            ...body,
          }),
        });
      }
    }
  }

  async persistSnapshot(model: StoredModel, snapshotId: string): Promise<void> {
    if (!model.snapshot || shouldUseMemoryPersistence()) return;
    await supabaseRest('valuation_input_snapshots', {
      method: 'POST',
      body: JSON.stringify({
        id: snapshotId,
        model_id: model.id,
        user_id: model.userId,
        engine_version: model.engineVersion,
        snapshot: model.snapshot,
      }),
    });
  }

  async saveCalculation(
    model: StoredModel,
    snapshotId: string,
    resultId: string,
  ): Promise<void> {
    if (shouldUseMemoryPersistence()) {
      memoryValuationStore.models.set(model.id, model);
      return;
    }
    await this.save(model);
    if (model.snapshot) {
      await this.persistSnapshot(model, snapshotId);
    }
    if (model.result) {
      await supabaseRest('valuation_results', {
        method: 'POST',
        body: JSON.stringify({
          id: resultId,
          model_id: model.id,
          snapshot_id: snapshotId,
          user_id: model.userId,
          method: model.method,
          engine_version: model.engineVersion,
          result: model.result,
        }),
      });
    }
  }

  async latestResult(modelId: string, userId: string): Promise<Record<string, unknown> | null> {
    const model = await this.get(modelId, userId);
    return model?.result ?? null;
  }

  async delete(id: string, userId: string): Promise<boolean> {
    if (shouldUseMemoryPersistence()) {
      const model = memoryValuationStore.models.get(id);
      if (!model || model.userId !== userId) return false;
      memoryValuationStore.models.delete(id);
      return true;
    }
    const existing = await this.get(id, userId);
    if (!existing) return false;
    await supabaseRest(
      `valuation_models?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    );
    return true;
  }
}

export const valuationRepository = new ValuationRepository();
