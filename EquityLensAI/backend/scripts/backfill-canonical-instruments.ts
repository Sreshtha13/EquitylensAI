/**
 * Idempotent backfill: market_instruments → instruments + instrument_listings
 * Links market_instruments.canonical_instrument_id (batched for ~3k rows).
 */
import { config as loadDotenv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { logger } from '../src/utils/logger.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadDotenv({ path: path.join(backendRoot, '.env') });

const BATCH = 100;

type MarketRow = {
  id: string;
  exchange: string;
  symbol: string;
  name: string;
  isin: string | null;
  sector: string | null;
  industry: string | null;
  asset_type: string;
  is_active: boolean;
  canonical_instrument_id: string | null;
};

type InstrumentRow = { id: string; isin: string | null };

type GroupKey = string;

function envHeaders(prefer?: string): Record<string, string> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || !process.env.SUPABASE_URL) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
  }
  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };
  if (prefer) headers.Prefer = prefer;
  return headers;
}

function baseUrl(): string {
  return process.env.SUPABASE_URL!.replace(/\/+$/, '');
}

async function fetchPaged<T>(resource: string): Promise<T[]> {
  const rows: T[] = [];
  let offset = 0;
  while (true) {
    const url = `${baseUrl()}/rest/v1/${resource}&limit=1000&offset=${offset}`;
    const res = await fetch(url, { headers: envHeaders() });
    if (!res.ok) throw new Error(`GET ${resource} failed: HTTP ${res.status}`);
    const page = (await res.json()) as T[];
    rows.push(...page);
    if (page.length < 1000) break;
    offset += 1000;
  }
  return rows;
}

function mapInstrumentType(assetType: string): string {
  if (assetType === 'equity' || assetType === 'index' || assetType === 'etf') return assetType;
  return 'other';
}

function groupKey(row: MarketRow): GroupKey {
  const isin = row.isin?.trim().toUpperCase();
  if (isin && isin.length === 12) return `isin:${isin}`;
  return `solo:${row.id}`;
}

async function postBatch<T>(
  table: string,
  body: unknown[],
  opts?: { onConflict?: string },
): Promise<T[]> {
  if (body.length === 0) return [];
  const qs = opts?.onConflict ? `?on_conflict=${opts.onConflict}` : '';
  const prefer = opts?.onConflict
    ? 'resolution=merge-duplicates,return=representation'
    : 'return=representation';
  const res = await fetch(`${baseUrl()}/rest/v1/${table}${qs}`, {
    method: 'POST',
    headers: envHeaders(prefer),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`POST ${table} failed: HTTP ${res.status} ${await res.text()}`);
  }
  return (await res.json()) as T[];
}

async function patchMarketLinks(
  updates: { id: string; canonical_instrument_id: string }[],
): Promise<void> {
  for (let i = 0; i < updates.length; i += BATCH) {
    const chunk = updates.slice(i, i + BATCH);
    await Promise.all(
      chunk.map((row) =>
        fetch(`${baseUrl()}/rest/v1/market_instruments?id=eq.${row.id}`, {
          method: 'PATCH',
          headers: envHeaders('return=minimal'),
          body: JSON.stringify({ canonical_instrument_id: row.canonical_instrument_id }),
        }).then((res) => {
          if (!res.ok) throw new Error(`PATCH market_instruments ${row.id}: HTTP ${res.status}`);
        }),
      ),
    );
  }
}

async function main(): Promise<void> {
  logger.info('Starting canonical instrument backfill (batched)');

  const marketRows = (
    await fetchPaged<MarketRow>(
      'market_instruments?select=id,exchange,symbol,name,isin,sector,industry,asset_type,is_active,canonical_instrument_id&order=exchange.asc,symbol.asc',
    )
  ).filter((row) => !row.canonical_instrument_id);

  if (marketRows.length === 0) {
    logger.info('No market_instruments rows need backfill');
    return;
  }

  const existingInstruments = await fetchPaged<InstrumentRow>('instruments?select=id,isin');
  const groupToInstrumentId = new Map<GroupKey, string>();
  for (const inst of existingInstruments) {
    if (inst.isin) groupToInstrumentId.set(`isin:${inst.isin.toUpperCase()}`, inst.id);
  }

  const groups = new Map<GroupKey, MarketRow[]>();
  for (const row of marketRows) {
    const key = groupKey(row);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  type InstrumentPayload = {
    isin: string | null;
    name: string;
    company_name: string;
    instrument_type: string;
    sector: string | null;
    industry: string | null;
    status: string;
  };

  const isinCreates: Array<{ key: GroupKey; payload: InstrumentPayload }> = [];
  const soloCreates: Array<{ key: GroupKey; payload: InstrumentPayload }> = [];

  for (const [key, rows] of groups) {
    if (groupToInstrumentId.has(key)) continue;
    const lead = rows[0];
    if (!lead) continue;
    const entry = {
      key,
      payload: {
        isin: key.startsWith('isin:') ? key.slice(5) : null,
        name: lead.name,
        company_name: lead.name,
        instrument_type: mapInstrumentType(lead.asset_type),
        sector: lead.sector,
        industry: lead.industry,
        status: rows.some((r) => r.is_active) ? 'active' : 'delisted',
      },
    };
    if (key.startsWith('isin:')) isinCreates.push(entry);
    else soloCreates.push(entry);
  }

  let instrumentsCreated = 0;

  for (let i = 0; i < isinCreates.length; i += BATCH) {
    const chunk = isinCreates.slice(i, i + BATCH);
    const created = await postBatch<{ id: string; isin: string | null }>(
      'instruments',
      chunk.map((c) => c.payload),
      { onConflict: 'isin' },
    );
    for (let j = 0; j < chunk.length; j += 1) {
      const meta = chunk[j]!;
      const row = created[j];
      if (!row?.id) continue;
      instrumentsCreated += 1;
      if (meta.payload.isin) {
        groupToInstrumentId.set(`isin:${meta.payload.isin}`, row.id);
      }
    }
  }

  for (let i = 0; i < soloCreates.length; i += BATCH) {
    const chunk = soloCreates.slice(i, i + BATCH);
    const created = await postBatch<{ id: string }>(
      'instruments',
      chunk.map((c) => c.payload),
    );
    for (let j = 0; j < chunk.length; j += 1) {
      const meta = chunk[j]!;
      const row = created[j];
      if (row?.id) {
        instrumentsCreated += 1;
        groupToInstrumentId.set(meta.key, row.id);
      }
    }
  }

  // Merge any ISIN instruments that already existed
  for (const inst of existingInstruments) {
    if (inst.isin) {
      groupToInstrumentId.set(`isin:${inst.isin.toUpperCase()}`, inst.id);
    }
  }

  const listingPayloads: Array<{
    instrument_id: string;
    exchange: string;
    trading_symbol: string;
    listing_status: string;
  }> = [];
  const linkPayloads: Array<{ id: string; canonical_instrument_id: string }> = [];

  for (const [key, rows] of groups) {
    const instrumentId = groupToInstrumentId.get(key);
    if (!instrumentId) {
      throw new Error(`Missing instrument id for group ${key}`);
    }
    for (const row of rows) {
      listingPayloads.push({
        instrument_id: instrumentId,
        exchange: row.exchange,
        trading_symbol: row.symbol,
        listing_status: row.is_active ? 'listed' : 'delisted',
      });
      linkPayloads.push({ id: row.id, canonical_instrument_id: instrumentId });
    }
  }

  let listingsCreated = 0;
  for (let i = 0; i < listingPayloads.length; i += BATCH) {
    const chunk = listingPayloads.slice(i, i + BATCH);
    try {
      await postBatch('instrument_listings', chunk);
      listingsCreated += chunk.length;
    } catch {
      for (const item of chunk) {
        const res = await fetch(`${baseUrl()}/rest/v1/instrument_listings`, {
          method: 'POST',
          headers: envHeaders('return=minimal'),
          body: JSON.stringify(item),
        });
        if (res.ok) listingsCreated += 1;
      }
    }
  }

  await patchMarketLinks(linkPayloads);

  logger.info(
    {
      marketRowsPending: marketRows.length,
      instrumentGroups: groups.size,
      instrumentsCreated,
      listingsCreated,
      linksUpdated: linkPayloads.length,
    },
    'Canonical instrument backfill finished',
  );
}

main().catch((err: unknown) => {
  logger.error({ err }, 'Canonical instrument backfill failed');
  process.exitCode = 1;
});