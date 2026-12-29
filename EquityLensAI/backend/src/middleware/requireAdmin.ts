import type { NextFunction, Request, Response } from 'express';
import { getEnv } from '../config/index.js';
import { AppError } from '../utils/appError.js';

function parseAllowlist(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.length > 0),
  );
}

export function isAdminUser(
  user: { id: string; email?: string | undefined; role?: string | undefined } | undefined,
): boolean {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'service_role') return true;

  const env = getEnv();
  const ids = parseAllowlist(env.ADMIN_USER_IDS);
  const emails = parseAllowlist(env.ADMIN_USER_EMAILS);
  if (ids.has(user.id.toLowerCase())) return true;
  if (user.email && emails.has(user.email.toLowerCase())) return true;
  return false;
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  const env = getEnv();

  if (!req.user) {
    next(new AppError('UNAUTHORIZED', 'Missing or invalid authorization header', 401));
    return;
  }

  if (env.NODE_ENV === 'test' && req.headers['x-test-admin'] === 'true') {
    next();
    return;
  }

  if (!isAdminUser(req.user)) {
    next(new AppError('FORBIDDEN', 'Administrator privileges are required', 403));
    return;
  }

  next();
}
