import { describe, expect, it } from 'vitest';
import {
  PRIVATE_TABLES,
  PUBLIC_READ_TABLES,
  SERVICE_ROLE_TABLES,
  extractCreatedTables,
  extractPolicies,
  extractRlsEnabledTables,
  listMigrationFiles,
} from '../src/db/migrationInventory.js';

describe('Database migration inventory', () => {
  const migrations = listMigrationFiles();
  const combinedSql = migrations.map((item) => item.sql).join('\n');

  it('lists migrations in chronological unique order', () => {
    expect(migrations.length).toBeGreaterThanOrEqual(10);
    const versions = migrations.map((item) => item.version);
    expect(versions).toEqual([...versions].sort());
    expect(new Set(versions).size).toBe(versions.length);
    expect(migrations.map((item) => item.filename)).toEqual(
      [...migrations.map((item) => item.filename)].sort(),
    );
  });

  it('does not contain destructive table or data wipes', () => {
    expect(combinedSql).not.toMatch(/\bdrop table\b/i);
    expect(combinedSql).not.toMatch(/\btruncate\b/i);
    expect(combinedSql).not.toMatch(/\bdelete from\b/i);
  });

  it('creates every required application table', () => {
    const created = new Set(migrations.flatMap((item) => extractCreatedTables(item.sql)));
    for (const table of [...PRIVATE_TABLES, ...PUBLIC_READ_TABLES, ...SERVICE_ROLE_TABLES]) {
      expect(created.has(table), `missing table ${table}`).toBe(true);
    }
  });

  it('enables RLS on every created application table', () => {
    const created = new Set(migrations.flatMap((item) => extractCreatedTables(item.sql)));
    const rls = new Set(migrations.flatMap((item) => extractRlsEnabledTables(item.sql)));
    for (const table of created) {
      expect(rls.has(table), `RLS not enabled for ${table}`).toBe(true);
    }
  });

  it('defines owner policies for private tables', () => {
    const policies = migrations.flatMap((item) => extractPolicies(item.sql));
    for (const table of PRIVATE_TABLES) {
      expect(
        policies.some((policy) => policy.table === table),
        `no RLS policy found for ${table}`,
      ).toBe(true);
    }
  });

  it('adds a watchlist_items UPDATE policy in the hardening migration', () => {
    const hardening = migrations.find((item) => item.filename.includes('rls_ownership_hardening'));
    expect(hardening).toBeDefined();
    const policies = extractPolicies(hardening?.sql ?? '');
    expect(
      policies.some(
        (policy) => policy.table === 'watchlist_items' && policy.command === 'update',
      ),
    ).toBe(true);
  });

  it('keeps the security-definer screener function executable only by service_role in the original grant', () => {
    const screener = migrations.find((item) => item.filename.includes('financial_screener'));
    expect(screener?.sql).toMatch(/security definer/i);
    expect(screener?.sql).toMatch(
      /grant execute on function public\.screen_financial_companies[\s\S]*to service_role/i,
    );
    expect(screener?.sql).toMatch(
      /revoke all on function public\.screen_financial_companies[\s\S]*from public, anon, authenticated/i,
    );
  });
});
