import { randomUUID } from 'node:crypto';
import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';

const memoryRecords: Array<Record<string, unknown>> = [];

export class DataProvenanceRepository {
  async upsertSourceRecord(input: {
    providerId: string;
    sourceIdentifier: string;
    sourceTimestamp?: string | null;
    rawPayload?: Record<string, unknown> | null;
    normalizationVersion?: string;
    instrumentId?: string | null;
    ingestionJobId?: string | null;
    relatedEntityType?: string;
    relatedEntityId?: string;
  }): Promise<string> {
    const id = randomUUID();
    const row = {
      id,
      provider_id: input.providerId,
      source_identifier: input.sourceIdentifier,
      source_timestamp: input.sourceTimestamp ?? null,
      ingested_at: new Date().toISOString(),
      raw_payload: input.rawPayload ?? null,
      normalization_version: input.normalizationVersion ?? '1.0.0',
      instrument_id: input.instrumentId ?? null,
      ingestion_job_id: input.ingestionJobId ?? null,
      related_entity_type: input.relatedEntityType ?? null,
      related_entity_id: input.relatedEntityId ?? null,
    };

    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      memoryRecords.push(row);
      return id;
    }

    await postgrestRequest(
      'data_source_records?on_conflict=provider_id,source_identifier',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(row),
      },
    );
    return id;
  }
}

export const dataProvenanceRepository = new DataProvenanceRepository();