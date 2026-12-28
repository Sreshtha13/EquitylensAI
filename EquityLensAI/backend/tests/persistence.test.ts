import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCache } from '../src/config/index.js';
import { portfolioRepository, memoryPortfolioStore } from '../src/portfolio/repositories/portfolioRepository.js';
import { newsRepository, memoryNewsStore } from '../src/news/repositories/newsRepository.js';
import { userRepository, memoryStore } from '../src/db/userRepository.js';
import { shouldUseMemoryPersistence } from '../src/db/persistence.js';

describe('durable persistence guarantees', () => {
  beforeEach(() => {
    resetEnvCache();
    memoryPortfolioStore.clear();
    memoryNewsStore.clear();
    memoryStore.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    resetEnvCache();
    memoryPortfolioStore.clear();
    memoryNewsStore.clear();
    memoryStore.clear();
  });

  it('uses in-memory persistence only in the isolated test environment', () => {
    loadEnv({
      NODE_ENV: 'test',
      FRONTEND_URL: 'http://localhost:3000',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });
    expect(shouldUseMemoryPersistence()).toBe(true);
  });

  it('does not treat development as an in-memory persistence environment', () => {
    loadEnv({
      NODE_ENV: 'development',
      FRONTEND_URL: 'http://localhost:3000',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });
    expect(shouldUseMemoryPersistence()).toBe(false);
  });

  it('throws when a durable portfolio write cannot reach the database', async () => {
    loadEnv({
      NODE_ENV: 'development',
      FRONTEND_URL: 'http://localhost:3000',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('connect ECONNREFUSED');
      }),
    );

    await expect(
      portfolioRepository.create({
        id: 'pf-fail-1',
        userId: 'user-1',
        name: 'Failing write',
        description: null,
        baseCurrency: 'INR',
        isDefault: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }),
    ).rejects.toMatchObject({ code: 'DATABASE_UNAVAILABLE' });
  });

  it('throws when a durable watchlist write is rejected by the database', async () => {
    loadEnv({
      NODE_ENV: 'development',
      FRONTEND_URL: 'http://localhost:3000',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('nope', { status: 500 })),
    );

    await expect(
      userRepository.createWatchlist('user-1', { name: 'Rejected write' }),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_FAILED' });
  });

  it('throws when durable news persistence fails instead of reporting a successful in-memory save', async () => {
    loadEnv({
      NODE_ENV: 'development',
      FRONTEND_URL: 'http://localhost:3000',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('connect ECONNREFUSED');
      }),
    );

    await expect(
      newsRepository.saveNewsItems([
        {
          id: 'news-fail-1',
          providerId: 'test',
          title: 'Durable news write',
          canonicalUrl: 'https://news.example.com/item',
          sourceName: 'Example',
          sourceType: 'news_publisher',
          publishedAt: '2026-10-22T09:00:00.000Z',
          retrievedAt: '2026-10-22T09:05:00.000Z',
          symbols: [],
          contentHash: 'abc123',
        },
      ]),
    ).rejects.toMatchObject({ code: 'DATABASE_UNAVAILABLE' });
  });

  it('persists in memory during isolated tests without calling the live database', async () => {
    loadEnv({
      NODE_ENV: 'test',
      FRONTEND_URL: 'http://localhost:3000',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const created = await portfolioRepository.create({
      id: 'pf-memory-1',
      userId: 'user-1',
      name: 'Test portfolio',
      description: null,
      baseCurrency: 'INR',
      isDefault: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(created.id).toBe('pf-memory-1');
    expect(fetchMock).not.toHaveBeenCalled();
    const listed = await portfolioRepository.listByUser('user-1');
    expect(listed).toHaveLength(1);
  });
});
