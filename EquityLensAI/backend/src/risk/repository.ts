import type { RedFlag } from '@equitylensai/shared';
import { supabaseRest } from '../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../db/persistence.js';

type RedFlagRow = {
  id: string;
  symbol: string;
  exchange: string;
  rule_id: string;
  rule_version: string;
  period: string | null;
  severity: RedFlag['severity'];
  status: RedFlag['status'];
  title: string;
  explanation: string;
  inputs: Record<string, unknown>;
  evidence: Array<Record<string, unknown>>;
  first_detected_at: string;
  last_evaluated_at: string;
  resolved_at: string | null;
};

class MemoryRiskStore {
  flags = new Map<string, RedFlag>();

  key(flag: Pick<RedFlag, 'symbol' | 'exchange' | 'ruleId' | 'period'>): string {
    return `${flag.symbol}|${flag.exchange}|${flag.ruleId}|${flag.period ?? ''}`;
  }

  clear(): void {
    this.flags.clear();
  }
}

export const memoryRiskStore = new MemoryRiskStore();

function mapRow(row: RedFlagRow): RedFlag {
  return {
    id: row.id,
    symbol: row.symbol,
    exchange: row.exchange,
    ruleId: row.rule_id,
    ruleVersion: row.rule_version,
    period: row.period,
    severity: row.severity,
    status: row.status,
    title: row.title,
    explanation: row.explanation,
    inputs: row.inputs ?? {},
    evidence: row.evidence ?? [],
    firstDetectedAt: row.first_detected_at,
    lastEvaluatedAt: row.last_evaluated_at,
    resolvedAt: row.resolved_at,
  };
}

export class RiskRepository {
  async listCompany(symbol: string, exchange: string, includeResolved = false): Promise<RedFlag[]> {
    if (shouldUseMemoryPersistence()) {
      return Array.from(memoryRiskStore.flags.values()).filter(
        (flag) =>
          flag.symbol === symbol &&
          flag.exchange === exchange &&
          (includeResolved || flag.status !== 'resolved'),
      );
    }
    let query = `red_flags?symbol=eq.${encodeURIComponent(symbol)}&exchange=eq.${encodeURIComponent(exchange)}&order=last_evaluated_at.desc`;
    if (!includeResolved) query += '&status=neq.resolved';
    const res = await supabaseRest<RedFlagRow[]>(query);
    return (res.data ?? []).map(mapRow);
  }

  async getById(id: string): Promise<RedFlag | null> {
    if (shouldUseMemoryPersistence()) {
      return memoryRiskStore.flags.get(id) ?? null;
    }
    const res = await supabaseRest<RedFlagRow[]>(`red_flags?id=eq.${encodeURIComponent(id)}&limit=1`);
    return res.data?.[0] ? mapRow(res.data[0]) : null;
  }

  async persistEvaluation(flags: RedFlag[]): Promise<RedFlag[]> {
    if (flags.length === 0) return [];
    const symbol = flags[0]!.symbol;
    const exchange = flags[0]!.exchange;
    const now = new Date().toISOString();

    if (shouldUseMemoryPersistence()) {
      const incomingKeys = new Set(flags.map((flag) => memoryRiskStore.key(flag)));
      for (const existing of memoryRiskStore.flags.values()) {
        if (existing.symbol === symbol && existing.exchange === exchange && existing.status === 'active') {
          if (!incomingKeys.has(memoryRiskStore.key(existing))) {
            memoryRiskStore.flags.set(existing.id, {
              ...existing,
              status: 'resolved',
              resolvedAt: now,
              lastEvaluatedAt: now,
            });
          }
        }
      }
      const saved: RedFlag[] = [];
      for (const flag of flags) {
        const existing = Array.from(memoryRiskStore.flags.values()).find(
          (item) => memoryRiskStore.key(item) === memoryRiskStore.key(flag) && item.status !== 'resolved',
        );
        const next = existing
          ? {
              ...existing,
              ...flag,
              id: existing.id,
              firstDetectedAt: existing.firstDetectedAt,
              lastEvaluatedAt: now,
            }
          : flag;
        memoryRiskStore.flags.set(next.id, next);
        saved.push(next);
      }
      return saved;
    }

    const current = await this.listCompany(symbol, exchange, true);
    const incoming = new Set(flags.map((flag) => `${flag.ruleId}|${flag.period ?? ''}`));
    for (const existing of current) {
      if (existing.status === 'active' && !incoming.has(`${existing.ruleId}|${existing.period ?? ''}`)) {
        await supabaseRest(`red_flags?id=eq.${encodeURIComponent(existing.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'resolved', resolved_at: now, last_evaluated_at: now }),
        });
      }
    }

    const saved: RedFlag[] = [];
    for (const flag of flags) {
      const existing = current.find(
        (item) =>
          item.ruleId === flag.ruleId &&
          (item.period ?? '') === (flag.period ?? '') &&
          item.status !== 'resolved',
      );
      if (existing) {
        await supabaseRest(`red_flags?id=eq.${encodeURIComponent(existing.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            severity: flag.severity,
            status: flag.status,
            explanation: flag.explanation,
            inputs: flag.inputs,
            evidence: flag.evidence,
            last_evaluated_at: now,
            rule_version: flag.ruleVersion,
          }),
        });
        saved.push({ ...existing, ...flag, id: existing.id, firstDetectedAt: existing.firstDetectedAt });
      } else {
        await supabaseRest('red_flags', {
          method: 'POST',
          body: JSON.stringify({
            id: flag.id,
            symbol: flag.symbol,
            exchange: flag.exchange,
            rule_id: flag.ruleId,
            rule_version: flag.ruleVersion,
            period: flag.period,
            severity: flag.severity,
            status: flag.status,
            title: flag.title,
            explanation: flag.explanation,
            inputs: flag.inputs,
            evidence: flag.evidence,
            first_detected_at: flag.firstDetectedAt,
            last_evaluated_at: flag.lastEvaluatedAt,
            resolved_at: flag.resolvedAt,
          }),
        });
        saved.push(flag);
      }
    }
    return saved;
  }
}

export const riskRepository = new RiskRepository();
