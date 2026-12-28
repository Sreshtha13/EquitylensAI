import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';

type CorporateActionRow = {
  id: string;
  instrument_id: string;
  action_type: string;
  announcement_date: string | null;
  ex_date: string | null;
  record_date: string | null;
  effective_date: string | null;
  ratio_numerator: number | string | null;
  ratio_denominator: number | string | null;
  amount_per_share: number | string | null;
  currency: string | null;
  external_reference: string | null;
  ingested_at: string;
};

export class CorporateActionService {
  async listForInstrument(instrumentId: string): Promise<
    Array<{
      id: string;
      actionType: string;
      announcementDate: string | null;
      exDate: string | null;
      recordDate: string | null;
      effectiveDate: string | null;
      ratioNumerator: number | null;
      ratioDenominator: number | null;
      amountPerShare: number | null;
      currency: string | null;
    }>
  > {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      return [];
    }

    const { data } = await postgrestRequest<CorporateActionRow[]>(
      `corporate_actions?instrument_id=eq.${encodeURIComponent(instrumentId)}&order=ex_date.desc.nullslast`,
    );

    return (data ?? []).map((row) => ({
      id: row.id,
      actionType: row.action_type,
      announcementDate: row.announcement_date,
      exDate: row.ex_date,
      recordDate: row.record_date,
      effectiveDate: row.effective_date,
      ratioNumerator: row.ratio_numerator !== null ? Number(row.ratio_numerator) : null,
      ratioDenominator: row.ratio_denominator !== null ? Number(row.ratio_denominator) : null,
      amountPerShare: row.amount_per_share !== null ? Number(row.amount_per_share) : null,
      currency: row.currency,
    }));
  }
}

export const corporateActionService = new CorporateActionService();