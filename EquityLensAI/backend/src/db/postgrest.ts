import { getEnv } from '../config/index.js';
import { AppError } from '../utils/appError.js';
import { logger } from '../utils/logger.js';

export type PostgrestResult<T> = {
  data: T | null;
  status: number;
  count: number | null;
};

export async function postgrestRequest<T>(
  resource: string,
  init: RequestInit = {},
): Promise<PostgrestResult<T>> {
  const env = getEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new AppError(
      'DATABASE_NOT_CONFIGURED',
      'Durable database storage is not configured',
      503,
    );
  }

  const url = `${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/${resource}`;
  const headers = new Headers(init.headers);
  headers.set('apikey', env.SUPABASE_SERVICE_ROLE_KEY);
  headers.set('Authorization', `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      signal: init.signal ?? AbortSignal.timeout(10_000),
    });
  } catch (error) {
    logger.error(
      {
        resource,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      },
      'Durable PostgREST request failed',
    );
    throw new AppError(
      'DATABASE_UNAVAILABLE',
      'The database could not be reached to complete this operation',
      503,
      { cause: error, retryable: true },
    );
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    logger.error(
      {
        resource,
        statusCode: response.status,
        method: init.method ?? 'GET',
        errorBody: errorBody.slice(0, 500),
      },
      'Durable PostgREST request was rejected',
    );
    throw new AppError(
      'PERSISTENCE_FAILED',
      'The database rejected the persistence operation',
      response.status >= 500 ? 503 : 502,
      { details: { statusCode: response.status, errorBody: errorBody.slice(0, 500) } },
    );
  }

  const text = await response.text();
  let data: T | null = null;
  if (text.trim().length > 0) {
    try {
      data = JSON.parse(text) as T;
    } catch (error) {
      throw new AppError(
        'PERSISTENCE_FAILED',
        'The database returned an invalid persistence response',
        502,
        { cause: error },
      );
    }
  }

  const contentRange = response.headers.get('content-range');
  let count: number | null = null;
  if (contentRange) {
    const total = contentRange.split('/')[1];
    if (total && total !== '*') {
      const parsed = Number(total);
      count = Number.isFinite(parsed) ? parsed : null;
    }
  }

  return { data, status: response.status, count };
}

/**
 * Compatibility adapter used while repositories migrate off silent `{ ok: false }` handling.
 * Failures throw; they are never converted into empty success payloads.
 */
export async function supabaseRest<T>(
  resource: string,
  init: RequestInit = {},
): Promise<{ data: T | null; status: number; ok: boolean; count: number | null }> {
  const result = await postgrestRequest<T>(resource, init);
  return { data: result.data, status: result.status, ok: true, count: result.count };
}
