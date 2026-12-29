import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/index.js';
import { openApiSpec } from '../src/docs/openapi.js';
import {
  findContractDrift,
  inventoryOpenApiOperations,
  inventoryRegisteredApiRoutes,
} from '../src/docs/routeInventory.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

describe('OpenAPI contract drift', () => {
  beforeAll(() => {
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'info',
    });
  });

  it('documents every registered /api/v1 route and method', () => {
    const registered = inventoryRegisteredApiRoutes();
    const documented = inventoryOpenApiOperations(openApiSpec);
    const drift = findContractDrift(registered, documented);

    expect(drift.undocumented, JSON.stringify(drift.undocumented, null, 2)).toEqual([]);
  });

  it('does not document obsolete /api/v1 operations', () => {
    const registered = inventoryRegisteredApiRoutes();
    const documented = inventoryOpenApiOperations(openApiSpec);
    const drift = findContractDrift(registered, documented);
    expect(drift.obsolete, JSON.stringify(drift.obsolete, null, 2)).toEqual([]);
  });

  it('keeps the static OpenAPI copy aligned with the in-code specification', () => {
    const staticSpec = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'docs', 'openapi.json'), 'utf8'),
    ) as { paths: Record<string, Record<string, unknown>> };

    const liveOps = inventoryOpenApiOperations(openApiSpec)
      .map((item) => `${item.method} ${item.path}`)
      .sort();
    const staticOps = inventoryOpenApiOperations(staticSpec)
      .map((item) => `${item.method} ${item.path}`)
      .sort();
    expect(staticOps).toEqual(liveOps);
  });

  it('marks authenticated private routes with BearerAuth in OpenAPI', () => {
    const privatePrefixes = [
      '/api/v1/users/',
      '/api/v1/watchlists',
      '/api/v1/favorites',
      '/api/v1/portfolios',
      '/api/v1/research',
      '/api/v1/copilot',
      '/api/v1/valuation/models',
      '/api/v1/notifications',
    ];
    for (const [routePath, methods] of Object.entries(openApiSpec.paths)) {
      if (!privatePrefixes.some((prefix) => routePath === prefix || routePath.startsWith(prefix))) {
        continue;
      }
      if (routePath === '/api/v1/research/templates') {
        // templates still require auth
      }
      for (const [method, operation] of Object.entries(methods)) {
        if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
        const security = (operation as { security?: unknown }).security;
        expect(security, `${method.toUpperCase()} ${routePath} missing security`).toEqual([
          { BearerAuth: [] },
        ]);
      }
    }
  });

  it('serves the live OpenAPI document used by the contract checks', async () => {
    const app = createApp();
    const response = await request(app).get('/openapi.json');
    expect(response.status).toBe(200);
    expect(Object.keys(response.body.paths).length).toBe(Object.keys(openApiSpec.paths).length);
  });
});
