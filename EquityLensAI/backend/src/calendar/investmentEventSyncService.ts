import { randomUUID } from 'node:crypto';
import type { CorporateAnnouncement, InvestmentEvent } from '@equitylensai/shared';
import { postgrestRequest } from '../db/postgrest.js';
import { isDurableStoreConfigured, shouldUseMemoryPersistence } from '../db/persistence.js';
import { newsRepository } from '../news/repositories/newsRepository.js';
import { corporateActionRepository } from '../modules/financial-data/repositories/corporateActionRepository.js';
import { canonicalInstrumentRepository } from '../modules/financial-data/repositories/canonicalInstrumentRepository.js';
import { phase5PortfolioRepository } from '../portfolio/repositories/phase5PortfolioRepository.js';
import { logger } from '../utils/logger.js';
import {
  isCalendarRelevantAnnouncementCategory,
  isIsoDate,
  mapAnnouncementCategoryToEventType,
  mapCorporateActionTypeToEventType,
  mapFinancialReportingPeriodToEventType,
  timezoneForExchange,
  toCalendarExchange,
  toIsoDate,
} from './eventCategoryMap.js';

export type InvestmentEventSyncMode = 'backfill' | 'incremental' | 'symbol';

export type InvestmentEventSyncOptions = {
  mode?: InvestmentEventSyncMode;
  symbol?: string;
  exchange?: string;
  since?: string;
};

export type InvestmentEventSyncResult = {
  mode: InvestmentEventSyncMode;
  announcementsRead: number;
  corporateActionsRead: number;
  financialStatementsRead: number;
  upserted: number;
  skippedMissingDate: number;
  skippedInvalid: number;
  duplicatesUpdated: number;
  errors: number;
};

type FinancialStatementSyncRow = {
  id: string;
  instrumentId: string;
  reportingPeriod: string;
  periodEnd: string;
  publicationDate: string;
  financialYear: string | null;
};

const PAGE_SIZE = 100;
const INCREMENTAL_LOOKBACK_MS = 14 * 24 * 60 * 60 * 1000;

function emptyResult(mode: InvestmentEventSyncMode): InvestmentEventSyncResult {
  return {
    mode,
    announcementsRead: 0,
    corporateActionsRead: 0,
    financialStatementsRead: 0,
    upserted: 0,
    skippedMissingDate: 0,
    skippedInvalid: 0,
    duplicatesUpdated: 0,
    errors: 0,
  };
}

function pickCorporateActionDate(row: {
  exDate: string | null;
  recordDate: string | null;
  effectiveDate: string | null;
  announcementDate: string | null;
}): { date: string; confirmed: boolean } | null {
  const exDate = toIsoDate(row.exDate);
  if (exDate) return { date: exDate, confirmed: true };
  const recordDate = toIsoDate(row.recordDate);
  if (recordDate) return { date: recordDate, confirmed: true };
  const effectiveDate = toIsoDate(row.effectiveDate);
  if (effectiveDate) return { date: effectiveDate, confirmed: true };
  const announcementDate = toIsoDate(row.announcementDate);
  if (announcementDate) return { date: announcementDate, confirmed: false };
  return null;
}

async function resolveInstrumentListing(
  instrumentId: string,
): Promise<{ symbol: string; exchange: 'NSE' | 'BSE' | 'US'; instrumentId: string } | null> {
  try {
    const instrument = await canonicalInstrumentRepository.getById(instrumentId);
    const listing = canonicalInstrumentRepository.pickListing(instrument);
    const exchange = toCalendarExchange(listing.exchange);
    if (!exchange) return null;
    return {
      symbol: listing.tradingSymbol.toUpperCase(),
      exchange,
      instrumentId: instrument.id,
    };
  } catch {
    return null;
  }
}

async function upsertNormalizedEvent(
  draft: Omit<InvestmentEvent, 'id' | 'ingestedAt' | 'updatedAt'> & { id?: string },
  result: InvestmentEventSyncResult,
): Promise<void> {
  if (!draft.sourceReference || !isIsoDate(draft.eventDate) || !draft.symbol || !draft.title) {
    result.skippedInvalid += 1;
    return;
  }

  const existing = await phase5PortfolioRepository.findInvestmentEventBySource(
    draft.sourceProvider,
    draft.sourceReference,
  );
  const now = new Date().toISOString();
  const event: InvestmentEvent = {
    id: existing?.id ?? draft.id ?? randomUUID(),
    instrumentId: draft.instrumentId,
    symbol: draft.symbol,
    exchange: draft.exchange,
    eventType: draft.eventType,
    title: draft.title,
    description: draft.description,
    eventDate: draft.eventDate,
    eventDateConfirmed: draft.eventDateConfirmed,
    eventStatus: draft.eventStatus,
    sourceProvider: draft.sourceProvider,
    sourceReference: draft.sourceReference,
    sourceUrl: draft.sourceUrl ?? null,
    verificationStatus: draft.verificationStatus,
    timezone: draft.timezone,
    ingestedAt: existing?.ingestedAt ?? now,
    updatedAt: now,
  };

  await phase5PortfolioRepository.upsertInvestmentEvent(event);
  result.upserted += 1;
  if (existing) result.duplicatesUpdated += 1;
}

async function listAnnouncementsPaged(options: {
  symbol?: string | undefined;
  exchange?: string | undefined;
  from?: string | undefined;
}): Promise<CorporateAnnouncement[]> {
  const items: CorporateAnnouncement[] = [];
  let page = 1;
  while (true) {
    const query: {
      symbol?: string;
      exchange?: string;
      from?: string;
      limit: number;
      page: number;
    } = {
      limit: PAGE_SIZE,
      page,
    };
    if (options.symbol) query.symbol = options.symbol;
    if (options.exchange) query.exchange = options.exchange;
    if (options.from) query.from = options.from;
    const batch = await newsRepository.getAnnouncements(query);
    items.push(...batch.items);
    if (batch.items.length === 0 || items.length >= batch.total || batch.items.length < PAGE_SIZE) {
      break;
    }
    page += 1;
  }
  return items;
}

async function listCorporateActionsPaged(ingestedSince?: string) {
  const rows = [];
  let offset = 0;
  while (true) {
    const syncQuery: { ingestedSince?: string; limit: number; offset: number } = {
      limit: PAGE_SIZE,
      offset,
    };
    if (ingestedSince) syncQuery.ingestedSince = ingestedSince;
    const batch = await corporateActionRepository.listForSync(syncQuery);
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }
  return rows;
}

async function listFinancialStatementsForSync(options: {
  ingestedSince?: string | undefined;
}): Promise<FinancialStatementSyncRow[]> {
  if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
    return [];
  }

  const rows: FinancialStatementSyncRow[] = [];
  let offset = 0;
  while (true) {
    let resource =
      `financial_statements?publication_date=not.is.null` +
      `&select=id,instrument_id,reporting_period,period_end,publication_date,financial_year,ingested_at` +
      `&order=publication_date.asc&limit=${PAGE_SIZE}&offset=${offset}`;
    if (options.ingestedSince) {
      resource += `&ingested_at=gte.${encodeURIComponent(options.ingestedSince)}`;
    }
    const { data } = await postgrestRequest<Array<Record<string, unknown>>>(resource);
    const batch = data ?? [];
    for (const row of batch) {
      const publicationDate = toIsoDate(String(row.publication_date ?? ''));
      const periodEnd = toIsoDate(String(row.period_end ?? ''));
      if (!publicationDate || !periodEnd) continue;
      rows.push({
        id: String(row.id),
        instrumentId: String(row.instrument_id),
        reportingPeriod: String(row.reporting_period),
        periodEnd,
        publicationDate,
        financialYear: (row.financial_year as string | null) ?? null,
      });
    }
    if (batch.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }
  return rows;
}

export class InvestmentEventSyncService {
  async sync(options: InvestmentEventSyncOptions = {}): Promise<InvestmentEventSyncResult> {
    const mode = options.mode ?? (options.symbol ? 'symbol' : 'incremental');
    const result = emptyResult(mode);
    const since =
      options.since ??
      (mode === 'incremental' ? new Date(Date.now() - INCREMENTAL_LOOKBACK_MS).toISOString() : undefined);

    const coveredAnnouncementIds = new Set<string>();

    const corporateActions = await listCorporateActionsPaged(
      mode === 'incremental' ? since : undefined,
    );
    result.corporateActionsRead = corporateActions.length;

    for (const action of corporateActions) {
      try {
        const listing = await resolveInstrumentListing(action.instrumentId);
        if (!listing) {
          result.skippedInvalid += 1;
          continue;
        }
        if (options.symbol && listing.symbol !== options.symbol.toUpperCase()) continue;
        if (options.exchange && listing.exchange !== toCalendarExchange(options.exchange)) continue;

        const dated = pickCorporateActionDate(action);
        if (!dated) {
          result.skippedMissingDate += 1;
          continue;
        }

        if (action.externalReference) {
          coveredAnnouncementIds.add(action.externalReference);
        }

        const eventType = mapCorporateActionTypeToEventType(action.actionType);
        await upsertNormalizedEvent(
          {
            instrumentId: listing.instrumentId,
            symbol: listing.symbol,
            exchange: listing.exchange,
            eventType,
            title: action.title || `${eventType.replace(/_/g, ' ')} — ${listing.symbol}`,
            description: action.title,
            eventDate: dated.date,
            eventDateConfirmed: dated.confirmed,
            eventStatus: dated.confirmed ? 'scheduled' : 'estimated',
            sourceProvider: 'corporate_actions',
            sourceReference: `corporate_action:${action.id}`,
            sourceUrl: null,
            verificationStatus: 'verified',
            timezone: timezoneForExchange(listing.exchange),
          },
          result,
        );
      } catch (error) {
        result.errors += 1;
        logger.warn({ err: error, actionId: action.id }, 'Corporate action calendar mapping failed');
      }
    }

    const announcements = await listAnnouncementsPaged({
      symbol: options.symbol,
      exchange: options.exchange,
      from: mode === 'incremental' ? since : undefined,
    });
    result.announcementsRead = announcements.length;

    for (const announcement of announcements) {
      try {
        if (!isCalendarRelevantAnnouncementCategory(announcement.category)) {
          continue;
        }
        if (coveredAnnouncementIds.has(announcement.id)) {
          continue;
        }

        const exchange = toCalendarExchange(announcement.exchange);
        const eventDate = toIsoDate(announcement.publishedAt);
        if (!exchange) {
          result.skippedInvalid += 1;
          continue;
        }
        if (!eventDate) {
          result.skippedMissingDate += 1;
          continue;
        }

        const eventType = mapAnnouncementCategoryToEventType(
          announcement.category,
          announcement.title,
        );
        await upsertNormalizedEvent(
          {
            instrumentId: null,
            symbol: announcement.symbol.toUpperCase(),
            exchange,
            eventType,
            title: announcement.title,
            description: announcement.description ?? announcement.sourceUrl ?? null,
            eventDate,
            eventDateConfirmed: true,
            eventStatus: eventDate < new Date().toISOString().slice(0, 10) ? 'completed' : 'scheduled',
            sourceProvider: 'announcements',
            sourceReference: `announcement:${announcement.id}`,
            sourceUrl: announcement.sourceUrl || announcement.documentUrl || null,
            verificationStatus: 'provider',
            timezone: timezoneForExchange(exchange),
          },
          result,
        );
      } catch (error) {
        result.errors += 1;
        logger.warn(
          { err: error, announcementId: announcement.id },
          'Announcement calendar mapping failed',
        );
      }
    }

    const statements = await listFinancialStatementsForSync({
      ingestedSince: mode === 'incremental' ? since : undefined,
    });
    result.financialStatementsRead = statements.length;

    for (const statement of statements) {
      try {
        const listing = await resolveInstrumentListing(statement.instrumentId);
        if (!listing) {
          result.skippedInvalid += 1;
          continue;
        }
        if (options.symbol && listing.symbol !== options.symbol.toUpperCase()) continue;
        if (options.exchange && listing.exchange !== toCalendarExchange(options.exchange)) continue;

        const eventType = mapFinancialReportingPeriodToEventType(statement.reportingPeriod);
        const periodLabel = statement.financialYear
          ? `${statement.reportingPeriod} ${statement.financialYear}`
          : `${statement.reportingPeriod} ended ${statement.periodEnd}`;
        await upsertNormalizedEvent(
          {
            instrumentId: listing.instrumentId,
            symbol: listing.symbol,
            exchange: listing.exchange,
            eventType,
            title: `${listing.symbol} ${periodLabel} results published`,
            description: `Publication date from stored financial statements. Period end ${statement.periodEnd}.`,
            eventDate: statement.publicationDate,
            eventDateConfirmed: true,
            eventStatus:
              statement.publicationDate < new Date().toISOString().slice(0, 10)
                ? 'completed'
                : 'scheduled',
            sourceProvider: 'financial_statements',
            sourceReference: `financial_statement:${statement.id}`,
            sourceUrl: null,
            verificationStatus: 'verified',
            timezone: timezoneForExchange(listing.exchange),
          },
          result,
        );
      } catch (error) {
        result.errors += 1;
        logger.warn(
          { err: error, statementId: statement.id },
          'Financial statement calendar mapping failed',
        );
      }
    }

    logger.info(result, 'Investment event synchronization completed');
    return result;
  }

  backfill(): Promise<InvestmentEventSyncResult> {
    return this.sync({ mode: 'backfill' });
  }

  syncIncremental(): Promise<InvestmentEventSyncResult> {
    return this.sync({ mode: 'incremental' });
  }

  syncSymbol(symbol: string, exchange: string): Promise<InvestmentEventSyncResult> {
    return this.sync({ mode: 'symbol', symbol, exchange });
  }
}

export const investmentEventSyncService = new InvestmentEventSyncService();

export function triggerInvestmentEventSync(reason: string): void {
  if (shouldUseMemoryPersistence()) return;
  void investmentEventSyncService.syncIncremental().catch((error) => {
    logger.warn({ err: error, reason }, 'Investment event sync trigger failed');
  });
}
