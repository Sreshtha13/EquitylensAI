import { supabaseRest } from '../../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../../db/persistence.js';
import type { NewsItem, CorporateAnnouncement, GroundedAiSummary } from '@equitylensai/shared';

class MemoryNewsStore {
  newsItems = new Map<string, NewsItem & { contentHash: string }>();
  newsByHash = new Map<string, string>();
  announcements = new Map<string, CorporateAnnouncement & { contentHash: string }>();
  announcementsByHash = new Map<string, string>();
  ingestionRuns: Array<{
    id: string;
    providerId: string;
    status: 'running' | 'success' | 'failed';
    itemsRetrieved: number;
    itemsInserted: number;
    duplicatesCount: number;
    errorMessage: string | null;
    startedAt: string;
    completedAt: string | null;
  }> = [];

  clear(): void {
    this.newsItems.clear();
    this.newsByHash.clear();
    this.announcements.clear();
    this.announcementsByHash.clear();
    this.ingestionRuns = [];
  }
}

export const memoryNewsStore = new MemoryNewsStore();

function stripHtml(value: string | null): string | null {
  if (!value) return value;
  const stripped = value
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
    .replace(/<\/?[a-zA-Z][^>]*$/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  if (!stripped || /^https?:\/\//i.test(stripped)) {
    return null;
  }

  return stripped;
}

function mapNewsRow(row: Record<string, unknown>): NewsItem {
  return {
    id: String(row.id),
    providerId: String(row.provider_id),
    externalId: (row.external_id as string | null) ?? null,
    title: stripHtml(String(row.title)) ?? String(row.title),
    canonicalUrl: String(row.canonical_url),
    sourceName: String(row.source_name),
    sourceType: row.source_type as NewsItem['sourceType'],
    publishedAt: (row.published_at as string | null) ?? null,
    retrievedAt: String(row.retrieved_at),
    language: (row.language as string | null) ?? null,
    contentExcerpt: stripHtml((row.content_excerpt as string | null) ?? null),
    category: (row.category as string | null) ?? null,
    aiSummary: (row.ai_summary as NewsItem['aiSummary']) ?? null,
    symbols: Array.isArray(row.company_news_associations)
      ? (row.company_news_associations as Array<Record<string, unknown>>).map((assoc) => ({
          symbol: String(assoc.symbol),
          exchange: assoc.exchange as NewsItem['symbols'][number]['exchange'],
          confidence: Number(assoc.confidence ?? 1),
          method: assoc.association_method as NewsItem['symbols'][number]['method'],
        }))
      : [],
  };
}

function mapAnnouncementRow(row: Record<string, unknown>): CorporateAnnouncement {
  return {
    id: String(row.id),
    providerId: String(row.provider_id),
    externalId: (row.external_id as string | null) ?? null,
    symbol: String(row.symbol),
    companyName: String(row.company_name),
    exchange: String(row.exchange),
    isin: (row.isin as string | null) ?? null,
    title: String(row.title),
    category: row.category as CorporateAnnouncement['category'],
    description: (row.description as string | null) ?? null,
    publishedAt: String(row.published_at),
    receivedAt: (row.received_at as string | null) ?? null,
    sourceUrl: String(row.source_url),
    documentUrl: (row.document_url as string | null) ?? null,
    fileSize: (row.file_size as string | null) ?? null,
    retrievedAt: String(row.retrieved_at),
    aiSummary: (row.ai_summary as CorporateAnnouncement['aiSummary']) ?? null,
  };
}

function encodeInFilter(values: string[]): string {
  return values.map((value) => `"${value.replace(/"/g, '\\"')}"`).join(',');
}

export const newsRepository = {
  async saveNewsItems(
    items: Array<NewsItem & { contentHash: string }>,
  ): Promise<{ inserted: number; duplicates: number }> {
    if (items.length === 0) {
      return { inserted: 0, duplicates: 0 };
    }

    if (shouldUseMemoryPersistence()) {
      let inserted = 0;
      let duplicates = 0;

      for (const item of items) {
        if (memoryNewsStore.newsByHash.has(item.contentHash)) {
          duplicates++;
          const existingId = memoryNewsStore.newsByHash.get(item.contentHash)!;
          const existing = memoryNewsStore.newsItems.get(existingId);
          if (existing) {
            existing.retrievedAt = item.retrievedAt;
          }
          continue;
        }

        memoryNewsStore.newsItems.set(item.id, item);
        memoryNewsStore.newsByHash.set(item.contentHash, item.id);
        inserted++;
      }

      return { inserted, duplicates };
    }

    const hashes = [...new Set(items.map((item) => item.contentHash))];
    const { data: existingRows } = await supabaseRest<Array<{ id: string; content_hash: string }>>(
      `news_items?content_hash=in.(${encodeInFilter(hashes)})&select=id,content_hash`,
    );
    const idByHash = new Map((existingRows ?? []).map((row) => [row.content_hash, row.id]));

    const toInsert = items.filter((item) => !idByHash.has(item.contentHash));
    const duplicates = items.length - toInsert.length;

    if (toInsert.length > 0) {
      await supabaseRest('news_items', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(
          toInsert.map((item) => ({
            id: item.id,
            provider_id: item.providerId,
            external_id: item.externalId,
            title: item.title,
            canonical_url: item.canonicalUrl,
            source_name: item.sourceName,
            source_type: item.sourceType,
            published_at: item.publishedAt,
            retrieved_at: item.retrievedAt,
            language: item.language,
            content_excerpt: item.contentExcerpt,
            content_hash: item.contentHash,
            category: item.category,
            ai_summary: item.aiSummary,
          })),
        ),
      });
      for (const item of toInsert) {
        idByHash.set(item.contentHash, item.id);
      }
    }

    const assocRows: Record<string, unknown>[] = [];
    for (const item of items) {
      const newsItemId = idByHash.get(item.contentHash) ?? item.id;
      for (const symbol of item.symbols) {
        assocRows.push({
          news_item_id: newsItemId,
          symbol: symbol.symbol,
          exchange: symbol.exchange,
          confidence: symbol.confidence,
          association_method: symbol.method,
        });
      }
    }

    if (assocRows.length > 0) {
      await supabaseRest('company_news_associations', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(assocRows),
      });
    }

    return { inserted: toInsert.length, duplicates };
  },

  async saveAnnouncements(
    items: Array<CorporateAnnouncement & { contentHash: string }>,
  ): Promise<{ inserted: number; duplicates: number }> {
    if (items.length === 0) {
      return { inserted: 0, duplicates: 0 };
    }

    if (shouldUseMemoryPersistence()) {
      let inserted = 0;
      let duplicates = 0;

      for (const item of items) {
        if (memoryNewsStore.announcementsByHash.has(item.contentHash)) {
          duplicates++;
          const existingId = memoryNewsStore.announcementsByHash.get(item.contentHash)!;
          const existing = memoryNewsStore.announcements.get(existingId);
          if (existing) {
            existing.retrievedAt = item.retrievedAt;
          }
          continue;
        }

        memoryNewsStore.announcements.set(item.id, item);
        memoryNewsStore.announcementsByHash.set(item.contentHash, item.id);
        inserted++;
      }

      return { inserted, duplicates };
    }

    const hashes = [...new Set(items.map((item) => item.contentHash))];
    const { data: existingRows } = await supabaseRest<Array<{ content_hash: string }>>(
      `corporate_announcements?content_hash=in.(${encodeInFilter(hashes)})&select=content_hash`,
    );
    const existingHashes = new Set((existingRows ?? []).map((row) => row.content_hash));
    const toInsert = items.filter((item) => !existingHashes.has(item.contentHash));

    if (toInsert.length > 0) {
      await supabaseRest('corporate_announcements', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(
          toInsert.map((item) => ({
            id: item.id,
            provider_id: item.providerId,
            external_id: item.externalId,
            symbol: item.symbol,
            company_name: item.companyName,
            exchange: item.exchange,
            isin: item.isin,
            title: item.title,
            category: item.category,
            description: item.description,
            published_at: item.publishedAt,
            received_at: item.receivedAt,
            source_url: item.sourceUrl,
            document_url: item.documentUrl,
            file_size: item.fileSize,
            content_hash: item.contentHash,
            retrieved_at: item.retrievedAt,
            ai_summary: item.aiSummary,
          })),
        ),
      });
    }

    return { inserted: toInsert.length, duplicates: items.length - toInsert.length };
  },

  async getNews(
    options: {
      symbol?: string | undefined;
      exchange?: string | undefined;
      category?: string | undefined;
      sourceType?: string | undefined;
      from?: string | undefined;
      to?: string | undefined;
      limit?: number | undefined;
      page?: number | undefined;
    } = {},
  ): Promise<{ items: NewsItem[]; total: number }> {
    const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 100);
    const page = Math.max(Number(options.page) || 1, 1);
    const offset = (page - 1) * limit;

    if (!shouldUseMemoryPersistence()) {
      const params = new URLSearchParams();
      const associationSelect = options.symbol
        ? 'company_news_associations!inner(symbol,exchange,confidence,association_method)'
        : 'company_news_associations(symbol,exchange,confidence,association_method)';
      params.set('select', `*,${associationSelect}`);
      params.set('order', 'published_at.desc.nullslast');
      params.set('limit', String(limit));
      params.set('offset', String(offset));
      if (options.category) params.set('category', `eq.${options.category}`);
      if (options.sourceType) params.set('source_type', `eq.${options.sourceType}`);
      if (options.from) params.append('published_at', `gte.${options.from}`);
      if (options.to) params.append('published_at', `lte.${options.to}`);
      if (options.symbol) {
        params.set('company_news_associations.symbol', `eq.${options.symbol.toUpperCase()}`);
        if (options.exchange) {
          params.set('company_news_associations.exchange', `eq.${options.exchange.toUpperCase()}`);
        }
      }

      const { data, count } = await supabaseRest<Array<Record<string, unknown>>>(
        `news_items?${params.toString()}`,
        { headers: { Prefer: 'count=exact' } },
      );
      const items = (data ?? []).map(mapNewsRow);
      return { items, total: count ?? items.length };
    }

    let all = Array.from(memoryNewsStore.newsItems.values());

    if (options.symbol) {
      const symUpper = options.symbol.toUpperCase();
      const exchUpper = options.exchange?.toUpperCase();
      all = all.filter((n) =>
        n.symbols.some((s) => s.symbol === symUpper && (!exchUpper || s.exchange === exchUpper)),
      );
    }

    if (options.category) {
      const catLower = options.category.toLowerCase();
      all = all.filter((n) => n.category?.toLowerCase() === catLower);
    }

    if (options.sourceType) {
      all = all.filter((n) => n.sourceType === options.sourceType);
    }

    if (options.from) {
      const fromTime = new Date(options.from).getTime();
      all = all.filter((n) => n.publishedAt && new Date(n.publishedAt).getTime() >= fromTime);
    }

    if (options.to) {
      const toTime = new Date(options.to).getTime();
      all = all.filter((n) => n.publishedAt && new Date(n.publishedAt).getTime() <= toTime);
    }

    all.sort((a, b) => {
      const aTime = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const bTime = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return bTime - aTime;
    });

    const total = all.length;
    const items = all.slice(offset, offset + limit);

    return { items, total };
  },

  async getAnnouncements(
    options: {
      symbol?: string | undefined;
      exchange?: string | undefined;
      category?: string | undefined;
      from?: string | undefined;
      to?: string | undefined;
      limit?: number | undefined;
      page?: number | undefined;
    } = {},
  ): Promise<{ items: CorporateAnnouncement[]; total: number }> {
    const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 100);
    const page = Math.max(Number(options.page) || 1, 1);
    const offset = (page - 1) * limit;

    if (!shouldUseMemoryPersistence()) {
      const params = new URLSearchParams();
      params.set('select', '*');
      params.set('order', 'published_at.desc');
      params.set('limit', String(limit));
      params.set('offset', String(offset));
      if (options.symbol) params.set('symbol', `eq.${options.symbol.toUpperCase()}`);
      if (options.exchange) params.set('exchange', `eq.${options.exchange.toUpperCase()}`);
      if (options.category) params.set('category', `eq.${options.category}`);
      if (options.from) params.append('published_at', `gte.${options.from}`);
      if (options.to) params.append('published_at', `lte.${options.to}`);

      const { data, count } = await supabaseRest<Array<Record<string, unknown>>>(
        `corporate_announcements?${params.toString()}`,
        { headers: { Prefer: 'count=exact' } },
      );
      const items = (data ?? []).map(mapAnnouncementRow);
      return { items, total: count ?? items.length };
    }

    let all = Array.from(memoryNewsStore.announcements.values());

    if (options.symbol) {
      const symUpper = options.symbol.toUpperCase();
      all = all.filter((a) => a.symbol === symUpper);
    }

    if (options.exchange) {
      const exchUpper = options.exchange.toUpperCase();
      all = all.filter((a) => a.exchange === exchUpper);
    }

    if (options.category) {
      all = all.filter((a) => a.category === options.category);
    }

    if (options.from) {
      const fromTime = new Date(options.from).getTime();
      all = all.filter((a) => new Date(a.publishedAt).getTime() >= fromTime);
    }

    if (options.to) {
      const toTime = new Date(options.to).getTime();
      all = all.filter((a) => new Date(a.publishedAt).getTime() <= toTime);
    }

    all.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

    const total = all.length;
    const items = all.slice(offset, offset + limit);

    return { items, total };
  },

  async getAnnouncementById(id: string): Promise<CorporateAnnouncement | null> {
    if (!shouldUseMemoryPersistence()) {
      const { data } = await supabaseRest<Array<Record<string, unknown>>>(
        `corporate_announcements?id=eq.${encodeURIComponent(id)}&limit=1`,
      );
      const row = data?.[0];
      return row ? mapAnnouncementRow(row) : null;
    }
    const found = memoryNewsStore.announcements.get(id);
    return found ? { ...found } : null;
  },

  async getNewsById(id: string): Promise<NewsItem | null> {
    if (!shouldUseMemoryPersistence()) {
      const { data } = await supabaseRest<Array<Record<string, unknown>>>(
        `news_items?id=eq.${encodeURIComponent(id)}&select=*,company_news_associations(symbol,exchange,confidence,association_method)&limit=1`,
      );
      const row = data?.[0];
      return row ? mapNewsRow(row) : null;
    }
    const found = memoryNewsStore.newsItems.get(id);
    return found ? { ...found } : null;
  },

  async updateNewsAiSummary(id: string, aiSummary: GroundedAiSummary): Promise<void> {
    if (!shouldUseMemoryPersistence()) {
      await supabaseRest(`news_items?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          ai_summary: aiSummary,
          updated_at: new Date().toISOString(),
        }),
      });
      return;
    }
    const item = memoryNewsStore.newsItems.get(id);
    if (item) {
      item.aiSummary = aiSummary;
    }
  },

  async updateAnnouncementAiSummary(id: string, aiSummary: GroundedAiSummary): Promise<void> {
    if (!shouldUseMemoryPersistence()) {
      await supabaseRest(`corporate_announcements?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          ai_summary: aiSummary,
          updated_at: new Date().toISOString(),
        }),
      });
      return;
    }
    const item = memoryNewsStore.announcements.get(id);
    if (item) {
      item.aiSummary = aiSummary;
    }
  },

  async recordIngestionRun(run: {
    providerId: string;
    status: 'running' | 'success' | 'failed';
    itemsRetrieved: number;
    itemsInserted: number;
    duplicatesCount: number;
    errorMessage?: string | null;
    completedAt?: string;
  }): Promise<void> {
    if (!shouldUseMemoryPersistence()) {
      await supabaseRest('news_ingestion_runs', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          provider_id: run.providerId,
          status: run.status,
          items_retrieved: run.itemsRetrieved,
          items_inserted: run.itemsInserted,
          duplicates_count: run.duplicatesCount,
          error_message: run.errorMessage || null,
          completed_at: run.completedAt || new Date().toISOString(),
        }),
      });
      return;
    }

    const record = {
      id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      providerId: run.providerId,
      status: run.status,
      itemsRetrieved: run.itemsRetrieved,
      itemsInserted: run.itemsInserted,
      duplicatesCount: run.duplicatesCount,
      errorMessage: run.errorMessage || null,
      startedAt: new Date().toISOString(),
      completedAt: run.completedAt || new Date().toISOString(),
    };
    memoryNewsStore.ingestionRuns.unshift(record);
    if (memoryNewsStore.ingestionRuns.length > 50) {
      memoryNewsStore.ingestionRuns.pop();
    }
  },

  async getIngestionRuns(): Promise<typeof memoryNewsStore.ingestionRuns> {
    if (!shouldUseMemoryPersistence()) {
      const { data } = await supabaseRest<Array<Record<string, unknown>>>(
        'news_ingestion_runs?select=*&order=started_at.desc&limit=50',
      );
      return (data ?? []).map((row) => ({
        id: String(row.id),
        providerId: String(row.provider_id),
        status: row.status as 'running' | 'success' | 'failed',
        itemsRetrieved: Number(row.items_retrieved ?? 0),
        itemsInserted: Number(row.items_inserted ?? 0),
        duplicatesCount: Number(row.duplicates_count ?? 0),
        errorMessage: (row.error_message as string | null) ?? null,
        startedAt: String(row.started_at),
        completedAt: (row.completed_at as string | null) ?? null,
      }));
    }
    return [...memoryNewsStore.ingestionRuns];
  },
};
