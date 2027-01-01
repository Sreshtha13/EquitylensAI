import { postgrestRequest } from '../../../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../../../db/persistence.js';
import { canonicalInstrumentRepository } from '../repositories/canonicalInstrumentRepository.js';
import { corporateActionRepository } from '../repositories/corporateActionRepository.js';
import { dataProviderRepository } from '../repositories/dataProviderRepository.js';
import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';
import { triggerInvestmentEventSync } from '../../../calendar/investmentEventSyncService.js';

type AnnouncementRow = {
  id: string;
  symbol: string;
  exchange: string;
  category: string;
  title: string;
  published_at: string;
};

function mapCategoryToAction(category: string): 'dividend' | 'stock_split' | 'bonus' | 'rights' | 'other' | null {
  switch (category) {
    case 'dividend':
      return 'dividend';
    case 'stock_split':
      return 'stock_split';
    case 'bonus_issue':
      return 'bonus';
    case 'rights_issue':
      return 'rights';
    default:
      return null;
  }
}

export async function runCorporateActionIngestion(
  job: IngestionJobRecord,
): Promise<IngestionRunResult> {
  const instrumentId = String(job.payload.instrumentId ?? job.instrumentId ?? '');
  let accepted = 0;
  let warnings = 0;

  if (!instrumentId) {
    return runGlobalCorporateActionSync(job);
  }

  const instrument = await canonicalInstrumentRepository.getById(instrumentId);
  const providers = await dataProviderRepository.listActive();
  const nse = providers.find((p) => p.providerCode === 'nse_announcements');
  const bse = providers.find((p) => p.providerCode === 'bse_announcements');
  const providerId = nse?.id ?? bse?.id;
  if (!providerId) {
    return {
      jobId: job.id,
      recordsAccepted: 0,
      recordsRejected: 0,
      warnings: 1,
      metadata: { reason: 'no_exchange_provider_registry' },
    };
  }

  for (const listing of instrument.listings) {
    const synced = await syncAnnouncementsForSymbol(
      listing.tradingSymbol,
      listing.exchange,
      instrumentId,
      providerId,
    );
    accepted += synced.accepted;
    warnings += synced.warnings;
  }

  if (accepted > 0) {
    triggerInvestmentEventSync('corporate-action-instrument-sync');
  }

  return {
    jobId: job.id,
    recordsAccepted: accepted,
    recordsRejected: 0,
    warnings,
    metadata: { instrumentId },
  };
}

async function runGlobalCorporateActionSync(job: IngestionJobRecord): Promise<IngestionRunResult> {
  if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
    return { jobId: job.id, recordsAccepted: 0, recordsRejected: 0, warnings: 0, metadata: {} };
  }

  const { data } = await postgrestRequest<AnnouncementRow[]>(
    'corporate_announcements?category=in.(dividend,stock_split,bonus_issue,rights_issue)&order=published_at.desc&limit=100',
  );
  const providers = await dataProviderRepository.listActive();
  const providerId = providers.find((p) => p.providerCode === 'nse_announcements')?.id;
  if (!providerId) {
    return { jobId: job.id, recordsAccepted: 0, recordsRejected: 0, warnings: 1, metadata: {} };
  }

  let accepted = 0;
  for (const row of data ?? []) {
    const actionType = mapCategoryToAction(row.category);
    if (!actionType) continue;
    const instrument = await canonicalInstrumentRepository.findByListingSymbol(row.symbol, row.exchange);
    if (!instrument) continue;
    const ok = await corporateActionRepository.upsertFromAnnouncement({
      instrumentId: instrument.id,
      providerId,
      actionType,
      announcementDate: row.published_at?.slice(0, 10) ?? null,
      externalReference: row.id,
      title: row.title,
    });
    if (ok) accepted += 1;
  }

  if (accepted > 0) {
    triggerInvestmentEventSync('corporate-action-global-sync');
  }

  return {
    jobId: job.id,
    recordsAccepted: accepted,
    recordsRejected: 0,
    warnings: 0,
    metadata: { scope: 'global_announcement_sync' },
  };
}

async function syncAnnouncementsForSymbol(
  symbol: string,
  exchange: string,
  instrumentId: string,
  providerId: string,
): Promise<{ accepted: number; warnings: number }> {
  if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
    return { accepted: 0, warnings: 0 };
  }

  const { data } = await postgrestRequest<AnnouncementRow[]>(
    `corporate_announcements?symbol=eq.${encodeURIComponent(symbol.toUpperCase())}&exchange=eq.${encodeURIComponent(exchange)}&category=in.(dividend,stock_split,bonus_issue,rights_issue)&order=published_at.desc&limit=50`,
  );

  let accepted = 0;
  for (const row of data ?? []) {
    const actionType = mapCategoryToAction(row.category);
    if (!actionType) continue;
    const ok = await corporateActionRepository.upsertFromAnnouncement({
      instrumentId,
      providerId,
      actionType,
      announcementDate: row.published_at?.slice(0, 10) ?? null,
      externalReference: row.id,
      title: row.title,
    });
    if (ok) accepted += 1;
  }
  return { accepted, warnings: accepted === 0 ? 1 : 0 };
}