import { getEnv } from '../config/index.js';

/**
 * In-memory repositories are permitted only in the isolated automated test environment.
 * Development and production must use durable PostgreSQL persistence.
 */
export function shouldUseMemoryPersistence(): boolean {
  return getEnv().NODE_ENV === 'test';
}

export function isDurableStoreConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
}
