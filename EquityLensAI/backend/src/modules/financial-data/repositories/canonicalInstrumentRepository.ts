import { createHash } from 'node:crypto';
import { postgrestRequest } from '../../../db/postgrest.js';
import { shouldUseMemoryPersistence, isDurableStoreConfigured } from '../../../db/persistence.js';
import { instrumentRepository } from '../../../market/instruments/repository.js';
import { SEED_INSTRUMENTS } from '../../../market/instruments/seedData.js';
import { marketService } from '../../../market/marketService.js';
import { AppError } from '../../../utils/appError.js';
import type { CanonicalInstrument, CanonicalListing } from '../types.js';

type InstrumentDbRow = {
  id: string;
  isin: string | null;
  name: string;
  company_name: string;
  instrument_type: string;
  sector: string | null;
  industry: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  instrument_listings?: ListingDbRow[];
};

type ListingDbRow = {
  id: string;
  instrument_id: string;
  exchange: string;
  trading_symbol: string;
  security_code: string | null;
  series: string | null;
  listing_status: string;
  valid_from: string;
  valid_to: string | null;
};

function mapListing(row: ListingDbRow): CanonicalListing {
  return {
    id: row.id,
    exchange: row.exchange,
    tradingSymbol: row.trading_symbol,
    securityCode: row.security_code,
    series: row.series,
    listingStatus: row.listing_status,
    validFrom: row.valid_from,
    validTo: row.valid_to,
  };
}

function mapInstrument(row: InstrumentDbRow, listings: ListingDbRow[]): CanonicalInstrument {
  return {
    id: row.id,
    isin: row.isin,
    name: row.name,
    companyName: row.company_name,
    instrumentType: row.instrument_type,
    sector: row.sector,
    industry: row.industry,
    status: row.status,
    listings: listings.map(mapListing),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function syntheticTestId(exchange: string, symbol: string): string {
  const digest = createHash('sha256').update(`${exchange}:${symbol}`).digest('hex').slice(0, 12);
  return `00000000-0000-4000-8000-${digest}`;
}

function recordToCanonical(record: {
  symbol: string;
  name: string;
  exchange: string;
  assetType: string;
  isin?: string | undefined;
}): CanonicalInstrument {
  const now = new Date().toISOString();
  return {
    id: syntheticTestId(record.exchange, record.symbol),
    isin: record.isin ?? null,
    name: record.name,
    companyName: record.name,
    instrumentType: record.assetType,
    sector: null,
    industry: null,
    status: 'active',
    listings: [
      {
        id: syntheticTestId(record.exchange, record.symbol),
        exchange: record.exchange,
        tradingSymbol: record.symbol,
        securityCode: null,
        series: null,
        listingStatus: 'listed',
        validFrom: now.slice(0, 10),
        validTo: null,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

function searchFromMemory(query: string, limit: number, exchange?: string): CanonicalInstrument[] {
  const items = marketService.searchInstruments({ query, limit: limit * 2 });
  const q = query.trim().toUpperCase();
  const results: CanonicalInstrument[] = [];
  for (const item of items) {
    if (exchange && item.exchange.toUpperCase() !== exchange.toUpperCase()) continue;
    if (
      !item.symbol.toUpperCase().includes(q) &&
      !item.name.toUpperCase().includes(q)
    ) {
      continue;
    }
    const record = instrumentRepository.getBySymbol(item.symbol, item.exchange);
    results.push(
      recordToCanonical({
        symbol: item.symbol,
        name: item.name,
        exchange: item.exchange,
        assetType: item.assetType,
        isin: record?.isin,
      }),
    );
    if (results.length >= limit) break;
  }
  return results;
}

export class CanonicalInstrumentRepository {
  async search(query: {
    q: string;
    exchange?: string | undefined;
    limit: number;
    offset: number;
  }): Promise<{ items: CanonicalInstrument[]; total: number }> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      const items = searchFromMemory(query.q, query.limit, query.exchange);
      return { items, total: items.length };
    }

    const term = encodeURIComponent(`%${query.q.trim()}%`);
    let filter =
      `or=(name.ilike.${term},company_name.ilike.${term})` +
      `&select=id,isin,name,company_name,instrument_type,sector,industry,status,created_at,updated_at` +
      `,instrument_listings(id,instrument_id,exchange,trading_symbol,security_code,series,listing_status,valid_from,valid_to)`;

    if (query.exchange) {
      filter += `&instrument_listings.exchange=eq.${encodeURIComponent(query.exchange.toUpperCase())}`;
    }

    const rangeEnd = query.offset + query.limit - 1;
    const { data, count } = await postgrestRequest<InstrumentDbRow[]>(
      `instruments?${filter}&order=name.asc`,
      {
        headers: {
          Prefer: 'count=exact',
          Range: `${query.offset}-${rangeEnd}`,
        },
      },
    );

    const rows = data ?? [];
    const items = rows.map((row) =>
      mapInstrument(row, row.instrument_listings ?? []),
    );
    return { items, total: count ?? items.length };
  }

  async getById(id: string): Promise<CanonicalInstrument> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      for (const seed of SEED_INSTRUMENTS) {
        if (syntheticTestId(seed.exchange, seed.symbol) === id) {
          return recordToCanonical(seed);
        }
      }
      const probe = marketService.searchInstruments({ query: 'A', limit: 100 });
      for (const item of probe) {
        const canonical = recordToCanonical({
          symbol: item.symbol,
          name: item.name,
          exchange: item.exchange,
          assetType: item.assetType,
        });
        if (canonical.id === id) return canonical;
      }
      throw new AppError('INSTRUMENT_NOT_FOUND', 'Canonical instrument not found', 404);
    }

    const { data } = await postgrestRequest<InstrumentDbRow[]>(
      `instruments?id=eq.${encodeURIComponent(id)}&select=id,isin,name,company_name,instrument_type,sector,industry,status,created_at,updated_at,instrument_listings(id,instrument_id,exchange,trading_symbol,security_code,series,listing_status,valid_from,valid_to)`,
    );

    const row = data?.[0];
    if (!row) {
      throw new AppError('INSTRUMENT_NOT_FOUND', 'Canonical instrument not found', 404);
    }
    return mapInstrument(row, row.instrument_listings ?? []);
  }

  async findByListingSymbol(
    symbol: string,
    exchange?: string,
  ): Promise<CanonicalInstrument | null> {
    if (shouldUseMemoryPersistence() || !isDurableStoreConfigured()) {
      const items = searchFromMemory(symbol, 5, exchange);
      const sym = symbol.toUpperCase();
      return (
        items.find((i) =>
          i.listings.some(
            (l) =>
              l.tradingSymbol.toUpperCase() === sym &&
              (!exchange || l.exchange.toUpperCase() === exchange.toUpperCase()),
          ),
        ) ?? null
      );
    }

    let resource =
      `instrument_listings?trading_symbol=eq.${encodeURIComponent(symbol.toUpperCase())}` +
      `&select=id,instrument_id,exchange,trading_symbol,security_code,series,listing_status,valid_from,valid_to`;
    if (exchange) {
      resource += `&exchange=eq.${encodeURIComponent(exchange.toUpperCase())}`;
    }
    resource += '&limit=1';

    const { data: listings } = await postgrestRequest<ListingDbRow[]>(resource);
    const listing = listings?.[0];
    if (!listing) return null;
    return this.getById(listing.instrument_id);
  }

  pickListing(
    instrument: CanonicalInstrument,
    exchange?: string,
  ): CanonicalListing {
    if (exchange) {
      const match = instrument.listings.find(
        (l) => l.exchange.toUpperCase() === exchange.toUpperCase(),
      );
      if (match) return match;
    }
    const nse = instrument.listings.find((l) => l.exchange === 'NSE');
    if (nse) return nse;
    const first = instrument.listings[0];
    if (!first) {
      throw new AppError('LISTING_NOT_FOUND', 'No exchange listing found for instrument', 404);
    }
    return first;
  }
}

export const canonicalInstrumentRepository = new CanonicalInstrumentRepository();