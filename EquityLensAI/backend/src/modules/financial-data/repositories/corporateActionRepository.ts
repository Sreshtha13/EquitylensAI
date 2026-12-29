import { randomUUID } from 'node:crypto';
import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';

const memoryActions: unknown[] = [];

export class CorporateActionRepository {
  async upsertFromAnnouncement(input: {
    instrumentId: string;
    providerId: string;
    actionType: 'dividend' | 'stock_split' | 'bonus' | 'rights' | 'buyback' | 'other';
    announcementDate: string | null;
    externalReference: string;
    title: string;
  }): Promise<boolean> {
    const row = {
      id: randomUUID(),
      instrument_id: input.instrumentId,
      provider_id: input.providerId,
      action_type: input.actionType,
      announcement_date: input.announcementDate,
      external_reference: input.externalReference,
      ingested_at: new Date().toISOString(),
    };

    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      memoryActions.push(row);
      return true;
    }

    try {
      await postgrestRequest(
        'corporate_actions?on_conflict=provider_id,external_reference',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(row),
        },
      );
      return true;
    } catch {
      return false;
    }
  }
}

export const corporateActionRepository = new CorporateActionRepository();