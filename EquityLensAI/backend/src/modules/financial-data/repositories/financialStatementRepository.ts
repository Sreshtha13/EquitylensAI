import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';
import type { IncomeStatement } from '@equitylensai/shared';

const memoryStatements: unknown[] = [];
const memoryMetrics: unknown[] = [];

export class FinancialStatementRepository {
  async upsertIncomeStatementBatch(
    instrumentId: string,
    providerId: string,
    statements: IncomeStatement[],
    consolidation: 'standalone' | 'consolidated',
    reportingPeriod: 'quarterly' | 'annual',
  ): Promise<number> {
    if (statements.length === 0) return 0;

    const rows = statements.map((s) => ({
      instrument_id: instrumentId,
      provider_id: providerId,
      statement_type: 'income_statement',
      consolidation_type: consolidation,
      reporting_period: reportingPeriod,
      period_end: s.periodEndDate,
      currency: s.currency,
      units: 'actual',
      raw_payload: s,
      ingested_at: new Date().toISOString(),
    }));

    const metricRows = statements.flatMap((s) => {
      const metrics: Array<{ code: string; name: string; value: number | null }> = [
        { code: 'total_revenue', name: 'Total Revenue', value: s.totalRevenue },
        { code: 'ebitda', name: 'EBITDA', value: s.ebitda },
        { code: 'net_income', name: 'Net Income', value: s.netIncome },
        { code: 'basic_eps', name: 'Basic EPS', value: s.basicEPS },
      ];
      return metrics
        .filter((m) => m.value !== null)
        .map((m) => ({
          instrument_id: instrumentId,
          provider_id: providerId,
          metric_code: m.code,
          metric_name: m.name,
          value: m.value,
          unit: s.currency,
          reporting_period: reportingPeriod,
          period_end: s.periodEndDate,
          consolidation_type: consolidation,
          ingested_at: new Date().toISOString(),
        }));
    });

    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      memoryStatements.push(...rows);
      memoryMetrics.push(...metricRows);
      return statements.length;
    }

    for (let i = 0; i < rows.length; i += 50) {
      await postgrestRequest(
        'financial_statements?on_conflict=instrument_id,statement_type,consolidation_type,reporting_period,period_end',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(rows.slice(i, i + 50)),
        },
      );
    }

    for (let i = 0; i < metricRows.length; i += 50) {
      await postgrestRequest(
        'financial_metrics?on_conflict=instrument_id,metric_code,reporting_period,period_end,consolidation_type,provider_id',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(metricRows.slice(i, i + 50)),
        },
      );
    }

    return statements.length;
  }

  async latestIngestedAt(instrumentId: string): Promise<string | null> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return memoryStatements.length > 0 ? new Date().toISOString() : null;
    }
    const { data } = await postgrestRequest<Array<{ ingested_at: string }>>(
      `financial_statements?instrument_id=eq.${encodeURIComponent(instrumentId)}&order=ingested_at.desc&limit=1&select=ingested_at`,
    );
    return data?.[0]?.ingested_at ?? null;
  }

  async listMetrics(
    instrumentId: string,
    limit = 200,
  ): Promise<
    Array<{
      metricCode: string;
      metricName: string;
      value: number;
      unit: string;
      periodEnd: string;
      reportingPeriod: string;
    }>
  > {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return [];
    }
    const { data } = await postgrestRequest<
      Array<{
        metric_code: string;
        metric_name: string;
        value: number;
        unit: string;
        period_end: string;
        reporting_period: string;
      }>
    >(
      `financial_metrics?instrument_id=eq.${encodeURIComponent(instrumentId)}&order=period_end.desc&limit=${limit}`,
    );
    return (data ?? []).map((r) => ({
      metricCode: r.metric_code,
      metricName: r.metric_name,
      value: Number(r.value),
      unit: r.unit,
      periodEnd: r.period_end,
      reportingPeriod: r.reporting_period,
    }));
  }
}

export const financialStatementRepository = new FinancialStatementRepository();