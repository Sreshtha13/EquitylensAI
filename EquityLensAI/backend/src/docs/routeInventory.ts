import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ROUTER_MOUNTS: Record<string, string> = {
  'healthRoutes.ts': '/health',
  'authRoutes.ts': '/auth',
  'userRoutes.ts': '/users',
  'researchRoutes.ts': '/research',
  'portfolioRoutes.ts': '/portfolios',
  'screenerRoutes.ts': '/screener',
  'compareRoutes.ts': '/compare',
  'alertsRoutes.ts': '/alerts',
  'notificationsRoutes.ts': '/notifications',
  'stocksRoutes.ts': '/stocks',
  'instrumentsRoutes.ts': '/instruments',
  'dataRoutes.ts': '/data',
  'adminRoutes.ts': '/admin',
  'marketRoutes.ts': '/market',
  'financialRoutes.ts': '/financial',
  'aiRoutes.ts': '/ai',
  'copilotRoutes.ts': '/copilot',
  'riskRoutes.ts': '/risk',
  'valuationRoutes.ts': '/valuation',
  'watchlistsRoutes.ts': '/watchlists',
  'favoritesRoutes.ts': '/favorites',
  'newsRoutes.ts': '/news',
  'announcementsRoutes.ts': '/announcements',
  'calendarRoutes.ts': '/calendar',
};

const METHOD_PATTERN = /\.(get|post|put|patch|delete)\(\s*['`]([^'"`]+)['`]/gi;

export type RouteContract = {
  method: string;
  path: string;
};

function toOpenApiPath(expressPath: string): string {
  const withParams = expressPath.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
  return withParams.replace(/\/+/g, '/');
}

function canonicalize(pathValue: string): string {
  return pathValue.replace(/\{[^}]+\}/g, '{param}');
}

export function inventoryRegisteredApiRoutes(): RouteContract[] {
  const routes: RouteContract[] = [
    { method: 'GET', path: '/' },
    { method: 'GET', path: '/api/v1' },
    { method: 'GET', path: '/api/v1/metrics' },
  ];

  const indexSource = fs.readFileSync(path.join(srcRoot, 'routes', 'index.ts'), 'utf8');
  if (!indexSource.includes("v1Router.get('/metrics'")) {
    throw new Error('Expected metrics route registration was not found');
  }

  for (const [filename, mount] of Object.entries(ROUTER_MOUNTS)) {
    const source = fs.readFileSync(path.join(srcRoot, 'routes', filename), 'utf8');
    let match: RegExpExecArray | null;
    const methodPattern = new RegExp(METHOD_PATTERN);
    while ((match = methodPattern.exec(source)) !== null) {
      const method = (match[1] ?? 'get').toUpperCase();
      const localPath = match[2] ?? '/';
      const joined = `${mount}${localPath === '/' ? '' : localPath}`;
      routes.push({
        method,
        path: `/api/v1${toOpenApiPath(joined)}`,
      });
    }
  }

  return routes;
}

export function inventoryOpenApiOperations(spec: {
  paths?: Record<string, Record<string, unknown>>;
}): RouteContract[] {
  const operations: RouteContract[] = [];
  for (const [routePath, methods] of Object.entries(spec.paths ?? {})) {
    for (const method of Object.keys(methods)) {
      if (['get', 'post', 'put', 'patch', 'delete'].includes(method.toLowerCase())) {
        operations.push({ method: method.toUpperCase(), path: routePath });
      }
    }
  }
  return operations;
}

export function findContractDrift(
  registered: RouteContract[],
  documented: RouteContract[],
): { undocumented: RouteContract[]; obsolete: RouteContract[] } {
  const documentedKeys = new Set(documented.map((item) => `${item.method} ${canonicalize(item.path)}`));
  const registeredKeys = new Set(registered.map((item) => `${item.method} ${canonicalize(item.path)}`));

  const undocumented = registered.filter(
    (item) => !documentedKeys.has(`${item.method} ${canonicalize(item.path)}`),
  );
  const obsolete = documented.filter((item) => {
    if (item.path === '/' || item.path.startsWith('/api/v1')) {
      return !registeredKeys.has(`${item.method} ${canonicalize(item.path)}`);
    }
    return false;
  });

  return { undocumented, obsolete };
}
