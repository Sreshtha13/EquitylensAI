import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
loadDotenv({ path: path.join(backendRoot, '.env') });

const emptyToUndefined = (value: unknown) => {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

const booleanStringToBoolean = (value: unknown) => {
  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    return value === 1;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    if (trimmed === '') {
      return false;
    }

    if (['true', '1', 'yes', 'on'].includes(trimmed)) {
      return true;
    }

    if (['false', '0', 'no', 'off'].includes(trimmed)) {
      return false;
    }
  }

  return value;
};

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

export class EnvValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Invalid environment configuration: ${issues.join('; ')}`);
    this.name = 'EnvValidationError';
    this.issues = issues;
  }
}

function looksLikeHostname(value: string): boolean {
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,5})?$/i.test(value);
}

function looksLikeLocalHost(value: string): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(value);
}

function coerceOriginCandidate(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new Error('FRONTEND_URL entries must not be empty or whitespace-only');
  }

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return trimmed;
  }

  // Preserve Render blueprint values that supply a hostname without a scheme.
  if (looksLikeHostname(trimmed)) {
    return `https://${trimmed}`;
  }

  if (looksLikeLocalHost(trimmed)) {
    return `http://${trimmed}`;
  }

  throw new Error(
    `FRONTEND_URL value "${trimmed}" is not a valid URL. Use an absolute http(s) origin such as https://app.example.com`,
  );
}

export function normalizeFrontendOrigin(raw: string, nodeEnv: 'development' | 'test' | 'production'): string {
  const candidate = coerceOriginCandidate(raw);

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(
      `FRONTEND_URL value "${raw.trim()}" is malformed. Provide an absolute http or https URL`,
    );
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(
      `FRONTEND_URL protocol "${parsed.protocol.replace(':', '')}" is not supported. Use http or https`,
    );
  }

  if (parsed.username || parsed.password) {
    throw new Error('FRONTEND_URL must not include credentials');
  }

  if (!parsed.hostname) {
    throw new Error('FRONTEND_URL must include a hostname');
  }

  const isLocal = LOCAL_HOSTS.has(parsed.hostname);
  if (nodeEnv === 'production' && parsed.protocol === 'http:' && !isLocal) {
    throw new Error(
      'FRONTEND_URL must use https in production unless the host is localhost for local container setups',
    );
  }

  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    throw new Error('FRONTEND_URL must be an origin without a path');
  }

  if (parsed.search || parsed.hash) {
    throw new Error('FRONTEND_URL must be an origin without query strings or fragments');
  }

  return parsed.origin;
}

export function normalizeFrontendUrlList(
  raw: string,
  nodeEnv: 'development' | 'test' | 'production',
): string {
  const parts = raw.split(',').map((part) => part.trim());
  if (parts.length === 0 || parts.every((part) => part.length === 0)) {
    throw new Error('FRONTEND_URL is required and must contain at least one origin');
  }

  const origins = parts.map((part) => {
    if (part.length === 0) {
      throw new Error('FRONTEND_URL must not contain empty comma-separated entries');
    }
    return normalizeFrontendOrigin(part, nodeEnv);
  });

  return origins.join(',');
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.preprocess(
      (val) => process.env.BACKEND_PORT ?? val,
      z.coerce.number().int().positive().default(4000),
    ),
    FRONTEND_URL: z.preprocess(emptyToUndefined, z.string().optional()),
    CORS_ORIGIN: z.preprocess(emptyToUndefined, z.string().optional()),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    SUPABASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
    SUPABASE_SERVICE_ROLE_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    GEMINI_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    GEMINI_MODEL: z.string().min(1).max(100).default('gemini-3.5-flash'),
    GEMINI_TIMEOUT_MS: z.coerce.number().int().positive().max(120000).default(30000),
    GEMINI_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().max(4096).default(1024),
    COPILOT_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().max(4096).default(2048),
    GEMINI_MAX_RETRIES: z.coerce.number().int().nonnegative().max(5).default(2),
    AI_RESEARCH_ENABLED: z.preprocess(booleanStringToBoolean, z.boolean()).default(false),
    AI_RESEARCH_RATE_LIMIT: z.coerce.number().int().positive().max(100).default(5),
    ANGEL_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    ANGEL_CLIENT_ID: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    ANGEL_PASSWORD: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    ANGEL_TOTP_SECRET: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    RESEND_FROM_EMAIL: z.string().default('EquityLensAI Alerts <alerts@equitylensai.com>'),
    FINANCIAL_DATA_WORKER_ENABLED: z.preprocess(booleanStringToBoolean, z.boolean()).default(false),
    FINANCIAL_DATA_WORKER_POLL_MS: z.coerce.number().int().positive().max(600_000).default(5000),
    FINANCIAL_DATA_SCHEDULE_STOCK_MASTER_MS: z.coerce
      .number()
      .int()
      .nonnegative()
      .max(7 * 24 * 60 * 60 * 1000)
      .default(0),
    FINANCIAL_DATA_SCHEDULE_NEWS_MS: z.coerce
      .number()
      .int()
      .nonnegative()
      .max(24 * 60 * 60 * 1000)
      .default(0),
    FINANCIAL_DATA_SCHEDULE_CORPORATE_ACTION_MS: z.coerce
      .number()
      .int()
      .nonnegative()
      .max(7 * 24 * 60 * 60 * 1000)
      .default(0),
    FINANCIAL_DATA_QUOTE_RECONCILIATION_ENABLED: z
      .preprocess(booleanStringToBoolean, z.boolean())
      .default(false),
    FINANCIAL_DATA_RECONCILIATION_TOLERANCE_PCT: z.coerce
      .number()
      .positive()
      .max(10)
      .default(1.5),
    ADMIN_USER_IDS: z.preprocess(emptyToUndefined, z.string().optional()),
    ADMIN_USER_EMAILS: z.preprocess(emptyToUndefined, z.string().optional()),
    ALERT_SCHEDULER_ENABLED: z.preprocess(booleanStringToBoolean, z.boolean()).default(true),
    ALERT_EVALUATION_INTERVAL_MS: z.coerce.number().int().positive().max(3_600_000).default(60_000),
    INVESTMENT_CALENDAR_SYNC_ENABLED: z.preprocess(booleanStringToBoolean, z.boolean()).default(true),
    INVESTMENT_CALENDAR_SYNC_INTERVAL_MS: z.coerce
      .number()
      .int()
      .positive()
      .max(7 * 24 * 60 * 60 * 1000)
      .default(24 * 60 * 60 * 1000),
  })
  .superRefine((env, context) => {
    if (env.AI_RESEARCH_ENABLED && !env.GEMINI_API_KEY) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['GEMINI_API_KEY'],
        message: 'GEMINI_API_KEY is required when AI_RESEARCH_ENABLED is true',
      });
    }

    const nodeEnv = env.NODE_ENV;
    const frontendUrl = env.FRONTEND_URL;

    if (!frontendUrl) {
      if (nodeEnv === 'production') {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['FRONTEND_URL'],
          message: 'FRONTEND_URL is required in production and must be an https origin',
        });
      }
      return;
    }

    try {
      normalizeFrontendUrlList(frontendUrl, nodeEnv);
    } catch (error) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['FRONTEND_URL'],
        message: error instanceof Error ? error.message : 'FRONTEND_URL is invalid',
      });
    }
  })
  .transform((env) => {
    const frontendUrl = env.FRONTEND_URL
      ? normalizeFrontendUrlList(env.FRONTEND_URL, env.NODE_ENV)
      : 'http://localhost:3000';

    return {
      ...env,
      FRONTEND_URL: frontendUrl,
    };
  });

export type Env = z.infer<typeof envSchema>;

function formatZodIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const pathLabel = issue.path.length > 0 ? issue.path.join('.') : 'environment';
    return `${pathLabel}: ${issue.message}`;
  });
}

export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new EnvValidationError(formatZodIssues(result.error));
  }
  return result.data;
}

export const envSchemaForTests = envSchema;
