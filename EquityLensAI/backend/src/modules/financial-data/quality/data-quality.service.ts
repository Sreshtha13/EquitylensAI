import { randomUUID } from 'node:crypto';
import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';
import type { ValidationIssue } from './market-observation-validator.js';

const memoryChecks: Array<Record<string, unknown>> = [];

export class DataQualityService {
  async recordCheck(input: {
    providerId?: string | null;
    validationType: string;
    validationStatus: 'passed' | 'failed' | 'warning' | 'skipped';
    severity: ValidationIssue['severity'];
    validationResult: Record<string, unknown>;
    errorDetails?: string;
    relatedEntityType?: string;
    relatedEntityId?: string;
  }): Promise<string> {
    const id = randomUUID();
    const row = {
      id,
      provider_id: input.providerId ?? null,
      validation_type: input.validationType,
      validation_status: input.validationStatus,
      severity: input.severity,
      validation_result: input.validationResult,
      error_details: input.errorDetails ?? null,
      related_entity_type: input.relatedEntityType ?? null,
      related_entity_id: input.relatedEntityId ?? null,
      executed_at: new Date().toISOString(),
    };

    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      memoryChecks.push(row);
      return id;
    }

    await postgrestRequest('data_quality_checks', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(row),
    });
    return id;
  }

  async listRecent(limit = 100): Promise<typeof memoryChecks> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return memoryChecks.slice(-limit);
    }
    const { data } = await postgrestRequest<typeof memoryChecks>(
      `data_quality_checks?order=executed_at.desc&limit=${limit}`,
    );
    return data ?? [];
  }
}

export const dataQualityService = new DataQualityService();