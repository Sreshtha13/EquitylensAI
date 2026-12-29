import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const MIGRATIONS_DIR = path.join(repoRoot, 'supabase', 'migrations');

export type MigrationFile = {
  filename: string;
  version: string;
  sql: string;
};

export function listMigrationFiles(dir = MIGRATIONS_DIR): MigrationFile[] {
  const filenames = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .sort();

  return filenames.map((filename) => {
    const version = filename.split('_')[0] ?? filename;
    return {
      filename,
      version,
      sql: fs.readFileSync(path.join(dir, filename), 'utf8'),
    };
  });
}

export function extractCreatedTables(sql: string): string[] {
  const tables = new Set<string>();
  const pattern = /create table if not exists public\.([a-z0-9_]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(sql)) !== null) {
    if (match[1]) {
      tables.add(match[1]);
    }
  }
  return [...tables];
}

export function extractRlsEnabledTables(sql: string): string[] {
  const tables = new Set<string>();
  const pattern = /alter table public\.([a-z0-9_]+) enable row level security/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(sql)) !== null) {
    if (match[1]) {
      tables.add(match[1]);
    }
  }
  return [...tables];
}

export function extractPolicies(sql: string): Array<{ name: string; table: string; command: string }> {
  const policies: Array<{ name: string; table: string; command: string }> = [];
  const pattern =
    /create policy "([^"]+)"\s+on public\.([a-z0-9_]+)\s+for (select|insert|update|delete|all)/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(sql)) !== null) {
    policies.push({
      name: match[1] ?? '',
      table: match[2] ?? '',
      command: (match[3] ?? '').toLowerCase(),
    });
  }
  return policies;
}

export const PRIVATE_TABLES = [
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
  'research_sessions',
  'research_messages',
  'research_evidence',
  'ai_usage_logs',
  'document_uploads',
  'document_extractions',
  'valuation_models',
  'valuation_assumptions',
  'valuation_scenarios',
  'valuation_input_snapshots',
  'valuation_results',
] as const;

export const PUBLIC_READ_TABLES = [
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
] as const;

export const SERVICE_ROLE_TABLES = [
  'financial_screener_metrics',
  'financial_screener_coverage',
  'data_source_records',
  'data_quality_checks',
  'ingestion_jobs',
  'red_flag_evaluations',
  'red_flags',
] as const;
