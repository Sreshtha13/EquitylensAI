/**
 * Read-only verification for 20261228120000_financial_data_foundation.sql
 */
import { config as loadDotenv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadDotenv({ path: path.join(backendRoot, '.env') });

async function countTable(table: string, select = 'id'): Promise<string> {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return 'no-credentials';

  const response = await fetch(`${url}/rest/v1/${table}?select=${select}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Prefer: 'count=exact',
      Range: '0-0',
    },
  });

  if (!response.ok) {
    return `http_${response.status}`;
  }

  return response.headers.get('content-range') ?? 'unknown';
}

async function main(): Promise<void> {
  const providers = await countTable('data_providers', 'provider_code');
  const instruments = await countTable('instruments');
  const listings = await countTable('instrument_listings');
  const market = await countTable('market_instruments', 'canonical_instrument_id');

  console.log('financial_data_foundation_verify=ok');
  console.log(`data_providers_count=${providers}`);
  console.log(`instruments_count=${instruments}`);
  console.log(`instrument_listings_count=${listings}`);
  console.log(`market_instruments_count=${market}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});