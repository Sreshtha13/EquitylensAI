/**
 * Read-only table existence probe. Prints HTTP status only.
 * Does not print credentials, row payloads, or private records.
 */
import { config as loadDotenv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadDotenv({ path: path.join(backendRoot, '.env') });

const TABLES = [
  'user_profiles',
  'user_preferences',
  'watchlists',
  'watchlist_items',
  'user_favorites',
  'alert_rules',
  'alert_events',
  'notifications',
  'notification_deliveries',
  'user_alert_preferences',
  'portfolios',
  'portfolio_transactions',
  'portfolio_snapshots',
  'saved_screens',
  'screener_runs',
  'saved_comparisons',
  'research_projects',
  'research_reports',
  'research_report_versions',
  'research_notes',
  'financial_screener_metrics',
  'financial_screener_coverage',
  'news_items',
  'company_news_associations',
  'corporate_announcements',
  'news_ingestion_runs',
  'market_instruments',
  'market_daily_observations',
  'calculation_versions',
  'data_providers',
  'instruments',
  'instrument_listings',
  'market_observations',
  'financial_statements',
  'financial_metrics',
  'corporate_actions',
  'data_source_records',
  'data_quality_checks',
  'ingestion_jobs',
  'schema_migrations',
  '_prisma_migrations',
];

async function main(): Promise<void> {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.log('probe=blocked reason=missing-database-credentials');
    process.exitCode = 2;
    return;
  }

  const host = new URL(url).host;
  console.log(`target_host=${host}`);
  console.log(`documented_production=${host.includes('ywbgmgszdjiylmzgwjvz') ? 'yes' : 'no'}`);

  for (const table of TABLES) {
    const response = await fetch(`${url}/rest/v1/${table}?select=*&limit=0`, {
      method: 'HEAD',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Prefer: 'count=exact',
      },
    });
    console.log(`${table}\t${response.status}`);
  }
}

void main();
