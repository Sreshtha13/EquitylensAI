import { describe, expect, it } from 'vitest';
import { envSchemaForTests, parseEnv } from '../src/config/env.js';

describe('environment validation', () => {
  it('accepts Phase 1 required variables and ignores empty optional integrations', () => {
    const parsed = envSchemaForTests.parse({
      NODE_ENV: 'development',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
      LOG_LEVEL: 'debug',
      SUPABASE_URL: '',
      GEMINI_API_KEY: '',
    });

    expect(parsed.PORT).toBe(4000);
    expect(parsed.SUPABASE_URL).toBeUndefined();
    expect(parsed.GEMINI_API_KEY).toBeUndefined();
    expect(parsed.FRONTEND_URL).toBe('http://localhost:3000');
  });

  it('rejects an invalid frontend origin', () => {
    const result = envSchemaForTests.safeParse({
      FRONTEND_URL: 'not-a-url',
    });

    expect(result.success).toBe(false);
  });

  it('requires a Gemini key only when AI research is enabled', () => {
    expect(
      envSchemaForTests.safeParse({
        AI_RESEARCH_ENABLED: 'false',
        GEMINI_API_KEY: '',
      }).success,
    ).toBe(true);

    expect(
      envSchemaForTests.safeParse({
        AI_RESEARCH_ENABLED: 'true',
        GEMINI_API_KEY: '',
      }).success,
    ).toBe(false);
  });

  it('accepts a valid production HTTPS URL', () => {
    const parsed = parseEnv({
      NODE_ENV: 'production',
      FRONTEND_URL: 'https://app.equitylensai.com',
    });
    expect(parsed.FRONTEND_URL).toBe('https://app.equitylensai.com');
  });

  it('accepts a valid local development URL', () => {
    const parsed = parseEnv({
      NODE_ENV: 'development',
      FRONTEND_URL: 'http://localhost:3000',
    });
    expect(parsed.FRONTEND_URL).toBe('http://localhost:3000');
  });

  it('accepts a Render-style hostname by normalizing it to https', () => {
    const parsed = parseEnv({
      NODE_ENV: 'production',
      FRONTEND_URL: 'equitylensai-frontend.onrender.com',
    });
    expect(parsed.FRONTEND_URL).toBe('https://equitylensai-frontend.onrender.com');
  });

  it('rejects malformed URLs', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        FRONTEND_URL: 'http://',
      }),
    ).toThrow(/FRONTEND_URL/);
  });

  it('rejects unsupported and unsafe protocols', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        FRONTEND_URL: 'javascript:alert(1)',
      }),
    ).toThrow(/protocol/);

    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        FRONTEND_URL: 'file:///etc/passwd',
      }),
    ).toThrow(/protocol/);

    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        FRONTEND_URL: 'ftp://files.example.com',
      }),
    ).toThrow(/protocol/);
  });

  it('rejects empty or whitespace-only FRONTEND_URL in production', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        FRONTEND_URL: '   ',
      }),
    ).toThrow(/FRONTEND_URL is required in production/);
  });

  it('rejects missing FRONTEND_URL in production and prevents startup parsing', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
      }),
    ).toThrow(/Invalid environment configuration/);
  });

  it('rejects non-local HTTP origins in production', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        FRONTEND_URL: 'http://app.equitylensai.com',
      }),
    ).toThrow(/https/);
  });

  it('preserves local docker HTTP localhost in production', () => {
    const parsed = parseEnv({
      NODE_ENV: 'production',
      FRONTEND_URL: 'http://localhost:3000',
    });
    expect(parsed.FRONTEND_URL).toBe('http://localhost:3000');
  });
});
