import request from 'supertest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv, resetEnvCache } from '../src/config/index.js';

describe('GET /api/v1/health', () => {
  beforeAll(() => {
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'info',
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'info',
    });
  });

  it('returns a successful health payload and request id', async () => {
    const app = createApp();
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toEqual(expect.any(String));
    expect(response.body).toMatchObject({
      success: true,
      data: {
        status: 'ok',
        service: 'equitylensai-api',
      },
    });
    expect(typeof response.body.data.timestamp).toBe('string');
  });

  it('echoes a caller-supplied request id', async () => {
    const app = createApp();
    const response = await request(app)
      .get('/api/v1/health')
      .set('X-Request-ID', 'test-request-id');

    expect(response.headers['x-request-id']).toBe('test-request-id');
  });

  it('returns readiness status from GET /api/v1/health/ready', async () => {
    const app = createApp();
    const response = await request(app).get('/api/v1/health/ready');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      ready: true,
      service: 'equitylensai-api',
      checks: expect.objectContaining({
        database: expect.any(Object),
        cache: expect.any(Object),
        memory: expect.any(Object),
      }),
    });
  });

  it('returns HTTP 503 when a configured database is unavailable', async () => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'info',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('connect ECONNREFUSED');
      }),
    );

    const app = createApp();
    const response = await request(app).get('/api/v1/health/ready');

    expect(response.status).toBe(503);
    expect(response.body.success).toBe(false);
    expect(response.body.data.ready).toBe(false);
    expect(response.body.data.status).toBe('not_ready');
    expect(response.body.data.checks.database.status).toBe('error');
    expect(JSON.stringify(response.body)).not.toContain('test-service-role-key');
    expect(JSON.stringify(response.body)).not.toContain('example.supabase.co');
  });

  it('returns HTTP 503 when a configured database ping times out', async () => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'info',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise((_resolve, reject) => {
            const error = new Error('The operation was aborted');
            error.name = 'TimeoutError';
            reject(error);
          }),
      ),
    );

    const app = createApp();
    const response = await request(app).get('/api/v1/health/ready');
    expect(response.status).toBe(503);
    expect(response.body.data.ready).toBe(false);
  });

  it('returns sanitized dependencies from GET /api/v1/health/dependencies', async () => {
    const app = createApp();
    const response = await request(app).get('/api/v1/health/dependencies');

    expect(response.status).toBe(200);
    expect(response.body.data.dependencies).toMatchObject({
      database: expect.objectContaining({ type: expect.any(String) }),
      marketDataPrimary: expect.objectContaining({ type: expect.any(String) }),
      marketDataFallback: expect.objectContaining({ type: expect.any(String) }),
      geminiAi: expect.objectContaining({ type: expect.any(String) }),
    });
    const jsonStr = JSON.stringify(response.body);
    expect(jsonStr).not.toContain('eyJ');
    expect(jsonStr).not.toContain('secret');
  });

  it('keeps liveness available when a configured database is unreachable', async () => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'info',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('connect ECONNREFUSED');
      }),
    );

    const app = createApp();
    const live = await request(app).get('/api/v1/health');
    const ready = await request(app).get('/api/v1/health/ready');

    expect(live.status).toBe(200);
    expect(live.body.data.status).toBe('ok');
    expect(ready.status).toBe(503);
    expect(ready.body.data.ready).toBe(false);
  });

  it('returns HTTP 503 when database credentials are rejected', async () => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'info',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'invalid-service-role-key',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 401,
      })),
    );

    const app = createApp();
    const response = await request(app).get('/api/v1/health/ready');
    expect(response.status).toBe(503);
    expect(response.body.data.ready).toBe(false);
    expect(JSON.stringify(response.body)).not.toContain('invalid-service-role-key');
  });

  it('returns not ready in development when the mandatory database is unconfigured', async () => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'development',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'info',
    });

    const app = createApp();
    const response = await request(app).get('/api/v1/health/ready');
    expect(response.status).toBe(503);
    expect(response.body.data.ready).toBe(false);
    expect(response.body.data.checks.database.message).toMatch(/not configured/i);
  });

  it('recovers readiness after a failed ping is followed by a successful ping', async () => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'info',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    });

    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('temporary outage'))
      .mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    const app = createApp();
    const failed = await request(app).get('/api/v1/health/ready');
    const recovered = await request(app).get('/api/v1/health/ready');

    expect(failed.status).toBe(503);
    expect(recovered.status).toBe(200);
    expect(recovered.body.data.ready).toBe(true);
  });

  it('does not fail readiness solely because optional providers are unconfigured', async () => {
    const app = createApp();
    const response = await request(app).get('/api/v1/health/ready');
    expect(response.status).toBe(200);
    expect(response.body.data.ready).toBe(true);
  });

  it('returns operational telemetry from GET /api/v1/metrics', async () => {
    const app = createApp();
    const response = await request(app).get('/api/v1/metrics');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      service: 'equitylensai-api',
      uptimeSeconds: expect.any(Number),
      http: expect.objectContaining({
        totalRequests: expect.any(Number),
        statusCodes: expect.any(Object),
      }),
      cache: expect.objectContaining({
        hits: expect.any(Number),
        misses: expect.any(Number),
      }),
    });
  });
});
