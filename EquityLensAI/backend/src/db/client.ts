import { getEnv } from '../config/index.js';
import { AppError } from '../utils/appError.js';
import { logger } from '../utils/logger.js';
import type { DatabaseClient, DatabaseStatus } from './types.js';

const DATABASE_PING_TIMEOUT_MS = 3000;

class SupabaseBoundaryClient implements DatabaseClient {
  private status: DatabaseStatus = 'unconfigured';

  isConfigured(): boolean {
    const env = getEnv();
    return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
  }

  getStatus(): DatabaseStatus {
    return this.status;
  }

  async ping(timeoutMs = DATABASE_PING_TIMEOUT_MS): Promise<{ ok: boolean; latencyMs: number }> {
    const started = Date.now();
    if (!this.isConfigured()) {
      this.status = 'unconfigured';
      return { ok: false, latencyMs: Date.now() - started };
    }

    const env = getEnv();
    const pingUrl = `${env.SUPABASE_URL!.replace(/\/+$/, '')}/rest/v1/user_profiles?select=id&limit=1`;

    try {
      const res = await fetch(pingUrl, {
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY!,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY!}`,
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      const ok = res.ok || res.status === 200 || res.status === 206;
      this.status = ok ? 'ready' : 'error';
      return { ok, latencyMs: Date.now() - started };
    } catch {
      this.status = 'error';
      return { ok: false, latencyMs: Date.now() - started };
    }
  }

  async connect(): Promise<void> {
    if (!this.isConfigured()) {
      this.status = 'unconfigured';
      throw new AppError('DATABASE_NOT_CONFIGURED', 'Database credentials are not configured', 503);
    }

    const ping = await this.ping();
    if (!ping.ok) {
      throw new AppError('DATABASE_UNAVAILABLE', 'Database connectivity check failed', 503);
    }

    logger.info({ latencyMs: ping.latencyMs }, 'Database connectivity verified');
  }

  async disconnect(): Promise<void> {
    this.status = 'unconfigured';
  }
}

export const dbClient: DatabaseClient = new SupabaseBoundaryClient();
export { DATABASE_PING_TIMEOUT_MS };
