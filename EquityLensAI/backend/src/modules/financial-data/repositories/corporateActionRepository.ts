import { randomUUID } from 'node:crypto';
import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';

export type CorporateActionSyncRow = {
  id: string;
  instrumentId: string;
  actionType: string;
  announcementDate: string | null;
  exDate: string | null;
  recordDate: string | null;
  effectiveDate: string | null;
  externalReference: string | null;
  ingestedAt: string;
  title: string | null;
};

type MemoryCorporateAction = CorporateActionSyncRow & {
  providerId: string;
};

const memoryActions: MemoryCorporateAction[] = [];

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
      memoryActions.push({
        id: row.id,
        instrumentId: input.instrumentId,
        actionType: input.actionType,
        announcementDate: input.announcementDate,
        exDate: null,
        recordDate: null,
        effectiveDate: null,
        externalReference: input.externalReference,
        ingestedAt: row.ingested_at,
        title: input.title,
        providerId: input.providerId,
      });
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

  async listForSync(options: { ingestedSince?: string; limit?: number; offset?: number } = {}): Promise<
    CorporateActionSyncRow[]
  > {
    const limit = options.limit ?? 500;
    const offset = options.offset ?? 0;

    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return memoryActions
        .filter((row) => !options.ingestedSince || row.ingestedAt >= options.ingestedSince)
        .slice(offset, offset + limit)
        .map(({ providerId: _providerId, ...row }) => row);
    }

    let resource =
      `corporate_actions?select=id,instrument_id,action_type,announcement_date,ex_date,record_date,effective_date,external_reference,ingested_at` +
      `&order=ingested_at.asc&limit=${limit}&offset=${offset}`;
    if (options.ingestedSince) {
      resource += `&ingested_at=gte.${encodeURIComponent(options.ingestedSince)}`;
    }

    const { data } = await postgrestRequest<Array<Record<string, unknown>>>(resource);
    return (data ?? []).map((row) => ({
      id: String(row.id),
      instrumentId: String(row.instrument_id),
      actionType: String(row.action_type),
      announcementDate: (row.announcement_date as string | null) ?? null,
      exDate: (row.ex_date as string | null) ?? null,
      recordDate: (row.record_date as string | null) ?? null,
      effectiveDate: (row.effective_date as string | null) ?? null,
      externalReference: (row.external_reference as string | null) ?? null,
      ingestedAt: String(row.ingested_at),
      title: null,
    }));
  }

  _clearMemory(): void {
    memoryActions.length = 0;
  }

  _seedMemory(row: CorporateActionSyncRow): void {
    memoryActions.push({ ...row, providerId: 'test-provider' });
  }
}

export const corporateActionRepository = new CorporateActionRepository();
