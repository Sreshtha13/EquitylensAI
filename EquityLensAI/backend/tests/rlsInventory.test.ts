import { describe, expect, it } from 'vitest';
import {
  PRIVATE_TABLES,
  extractPolicies,
  listMigrationFiles,
} from '../src/db/migrationInventory.js';

describe('RLS policy inventory', () => {
  const policies = listMigrationFiles().flatMap((item) => extractPolicies(item.sql));

  it('covers SELECT for every private table', () => {
    for (const table of PRIVATE_TABLES) {
      const tablePolicies = policies.filter((policy) => policy.table === table);
      expect(
        tablePolicies.some((policy) => policy.command === 'select' || policy.command === 'all'),
        `${table} is missing a SELECT/ALL policy`,
      ).toBe(true);
    }
  });

  it('does not grant public read policies on private tables', () => {
    const combined = listMigrationFiles()
      .map((item) => item.sql)
      .join('\n');
    for (const table of PRIVATE_TABLES) {
      const publicRead = new RegExp(
        `create policy "[^"]+"\\s+on public\\.${table}\\s+for select\\s+using \\(true\\)`,
        'i',
      );
      expect(publicRead.test(combined), `${table} has a public SELECT policy`).toBe(false);
    }
  });

  it('keeps ownership predicates bound to auth.uid()', () => {
    const combined = listMigrationFiles()
      .map((item) => item.sql)
      .join('\n');
    expect(combined).toMatch(/auth\.uid\(\)/);
    expect(combined).not.toMatch(/using\s*\(\s*true\s*\)[\s\S]{0,40}watchlists/i);
  });
});
