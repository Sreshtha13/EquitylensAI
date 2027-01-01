import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadEnv, resetEnvCache } from '../src/config/index.js';
import {
  mapAnnouncementCategoryToEventType,
  mapCorporateActionTypeToEventType,
  toIsoDate,
} from '../src/calendar/eventCategoryMap.js';
import {
  mapInvestmentEventRow,
  toInvestmentEventRow,
} from '../src/calendar/investmentEventMapping.js';
import { investmentEventSyncService } from '../src/calendar/investmentEventSyncService.js';
import { investmentEventScheduler } from '../src/calendar/investmentEventScheduler.js';
import { memoryNewsStore, newsRepository } from '../src/news/repositories/newsRepository.js';
import {
  memoryPhase5Store,
  phase5PortfolioRepository,
} from '../src/portfolio/repositories/phase5PortfolioRepository.js';
import { corporateActionRepository } from '../src/modules/financial-data/repositories/corporateActionRepository.js';
import { canonicalInstrumentRepository } from '../src/modules/financial-data/repositories/canonicalInstrumentRepository.js';
import { marketIntelligenceService } from '../src/market/marketIntelligenceService.js';
import type { CorporateAnnouncement, InvestmentEvent } from '@equitylensai/shared';

function announcement(
  partial: Partial<CorporateAnnouncement> & Pick<CorporateAnnouncement, 'id' | 'category' | 'title'>,
): CorporateAnnouncement & { contentHash: string } {
  return {
    providerId: 'nse_announcements',
    externalId: partial.id,
    symbol: 'INFY',
    companyName: 'Test Company',
    exchange: 'NSE',
    description: partial.title,
    publishedAt: '2026-10-22T10:00:00.000Z',
    sourceUrl: 'https://example.com/filing',
    retrievedAt: '2026-10-22T12:00:00.000Z',
    contentHash: partial.id,
    ...partial,
  };
}

describe('Investment calendar pipeline', () => {
  const app = createApp();

  beforeAll(() => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'error',
    });
  });

  beforeEach(() => {
    memoryNewsStore.clear();
    memoryPhase5Store.clear();
    corporateActionRepository._clearMemory();
  });

  afterEach(() => {
    investmentEventScheduler.stop();
    memoryNewsStore.clear();
    memoryPhase5Store.clear();
    corporateActionRepository._clearMemory();
  });

  it('maps database snake_case rows to camelCase investment events', () => {
    const mapped = mapInvestmentEventRow({
      id: 'evt-1',
      instrument_id: null,
      symbol: 'infy',
      exchange: 'nse',
      event_type: 'dividend',
      title: 'Dividend declared',
      description: 'Board recommended a dividend',
      event_date: '2026-10-22',
      event_date_confirmed: true,
      event_status: 'completed',
      source_provider: 'announcements',
      source_reference: 'announcement:ann-1',
      source_url: 'https://example.com/filing',
      verification_status: 'provider',
      timezone: 'Asia/Kolkata',
      ingested_at: '2026-10-22T12:00:00.000Z',
      updated_at: '2026-10-22T12:00:00.000Z',
    });

    expect(mapped).toMatchObject({
      eventType: 'dividend',
      eventDate: '2026-10-22',
      sourceProvider: 'announcements',
      sourceReference: 'announcement:ann-1',
      sourceUrl: 'https://example.com/filing',
      symbol: 'INFY',
      exchange: 'NSE',
    });
  });

  it('writes camelCase investment events as snake_case database rows', () => {
    const event: InvestmentEvent = {
      id: 'evt-1',
      instrumentId: null,
      symbol: 'INFY',
      exchange: 'NSE',
      eventType: 'quarterly_results',
      title: 'Results published',
      description: null,
      eventDate: '2026-10-22',
      eventDateConfirmed: true,
      eventStatus: 'completed',
      sourceProvider: 'announcements',
      sourceReference: 'announcement:ann-1',
      sourceUrl: 'https://example.com/filing',
      verificationStatus: 'provider',
      timezone: 'Asia/Kolkata',
      ingestedAt: '2026-10-22T12:00:00.000Z',
      updatedAt: '2026-10-22T12:00:00.000Z',
    };

    expect(toInvestmentEventRow(event)).toMatchObject({
      event_type: 'quarterly_results',
      event_date: '2026-10-22',
      source_provider: 'announcements',
      source_reference: 'announcement:ann-1',
      source_url: 'https://example.com/filing',
    });
    expect(toInvestmentEventRow(event, { includeSourceUrl: false }).source_url).toBeUndefined();
    expect(String(toInvestmentEventRow(event, { includeSourceUrl: false }).description)).toContain(
      'https://example.com/filing',
    );
  });

  it('normalizes announcement and corporate-action categories', () => {
    expect(mapAnnouncementCategoryToEventType('financial_results')).toBe('quarterly_results');
    expect(mapAnnouncementCategoryToEventType('board_meetings')).toBe('board_meeting');
    expect(mapAnnouncementCategoryToEventType('board_meetings', 'Notice of AGM')).toBe('agm');
    expect(mapAnnouncementCategoryToEventType('dividend')).toBe('dividend');
    expect(mapAnnouncementCategoryToEventType('bonus_issue')).toBe('bonus_issue');
    expect(mapAnnouncementCategoryToEventType('stock_split')).toBe('stock_split');
    expect(mapAnnouncementCategoryToEventType('rights_issue')).toBe('rights_issue');
    expect(mapCorporateActionTypeToEventType('bonus')).toBe('bonus_issue');
    expect(mapCorporateActionTypeToEventType('rights')).toBe('rights_issue');
  });

  it('rejects missing or invalid event dates', () => {
    expect(toIsoDate(null)).toBeNull();
    expect(toIsoDate('')).toBeNull();
    expect(toIsoDate('22-10-2026')).toBeNull();
    expect(toIsoDate('2026-10-22T10:00:00.000Z')).toBe('2026-10-22');
  });

  it('backfills announcements into investment events and keeps source links', async () => {
    await newsRepository.saveAnnouncements([
      announcement({
        id: 'ann-div-1',
        category: 'dividend',
        title: 'Outcome of Board Meeting - Dividend Recommendation',
      }),
      announcement({
        id: 'ann-results-1',
        category: 'financial_results',
        title: 'Unaudited financial results',
        publishedAt: '2026-11-01T10:00:00.000Z',
      }),
      announcement({
        id: 'ann-board-1',
        category: 'board_meetings',
        title: 'Board meeting intimation',
        publishedAt: '2026-11-05T10:00:00.000Z',
      }),
    ]);

    const result = await investmentEventSyncService.backfill();
    const events = await phase5PortfolioRepository.listInvestmentEvents({ limit: 50 });

    expect(result.upserted).toBe(3);
    expect(events).toHaveLength(3);
    expect(events.map((event) => event.eventType).sort()).toEqual([
      'board_meeting',
      'dividend',
      'quarterly_results',
    ]);
    expect(events[0]?.sourceUrl).toBe('https://example.com/filing');
    expect(events.every((event) => event.sourceReference?.startsWith('announcement:'))).toBe(true);
  });

  it('does not create duplicates when synchronization is rerun', async () => {
    await newsRepository.saveAnnouncements([
      announcement({
        id: 'ann-div-1',
        category: 'dividend',
        title: 'Dividend Recommendation',
      }),
    ]);

    await investmentEventSyncService.backfill();
    const first = await phase5PortfolioRepository.listInvestmentEvents({ limit: 10 });
    await investmentEventSyncService.backfill();
    const second = await phase5PortfolioRepository.listInvestmentEvents({ limit: 10 });

    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(second[0]?.id).toBe(first[0]?.id);
  });

  it('skips corporate actions that have no usable source date', async () => {
    const instrument = await canonicalInstrumentRepository.findByListingSymbol('INFY', 'NSE');
    expect(instrument).not.toBeNull();
    corporateActionRepository._seedMemory({
      id: 'ca-missing-date',
      instrumentId: instrument!.id,
      actionType: 'dividend',
      announcementDate: null,
      exDate: null,
      recordDate: null,
      effectiveDate: null,
      externalReference: 'ann-missing',
      ingestedAt: new Date().toISOString(),
      title: 'Dividend without dates',
    });

    const result = await investmentEventSyncService.backfill();
    const events = await phase5PortfolioRepository.listInvestmentEvents({ limit: 10 });
    expect(result.skippedMissingDate).toBe(1);
    expect(events).toHaveLength(0);
  });

  it('runs scheduled incremental synchronization', async () => {
    await newsRepository.saveAnnouncements([
      announcement({
        id: 'ann-recent',
        category: 'stock_split',
        title: 'Stock split announcement',
        publishedAt: new Date().toISOString(),
      }),
    ]);

    const result = await investmentEventScheduler.runIncremental();
    const events = await phase5PortfolioRepository.listInvestmentEvents({ limit: 10 });
    expect(result?.upserted).toBe(1);
    expect(events[0]?.eventType).toBe('stock_split');
  });

  it('returns mapped calendar API events for historical months', async () => {
    await newsRepository.saveAnnouncements([
      announcement({
        id: 'ann-div-1',
        category: 'dividend',
        title: 'Dividend Recommendation',
        publishedAt: '2026-10-22T10:00:00.000Z',
      }),
    ]);
    await investmentEventSyncService.backfill();

    const res = await request(app).get('/api/v1/calendar/events?from=2026-10-01&to=2026-10-31');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.events).toHaveLength(1);
    expect(res.body.data.events[0]).toMatchObject({
      symbol: 'INFY',
      eventType: 'dividend',
      eventDate: '2026-10-22',
      sourceProvider: 'announcements',
    });
  });

  it('exposes upcoming synchronized events on the markets overview', async () => {
    const upcoming = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    await newsRepository.saveAnnouncements([
      announcement({
        id: 'ann-upcoming-results',
        category: 'financial_results',
        title: 'Upcoming quarterly results filing',
        publishedAt: upcoming,
      }),
    ]);
    await investmentEventSyncService.backfill();

    const overview = await marketIntelligenceService.getEnrichedOverview('nse');
    expect(overview.upcomingEarnings?.some((event) => event.symbol === 'INFY')).toBe(true);
  });
});
