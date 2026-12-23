import { z } from 'zod';

const normalizeUrl = (val: unknown) => {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (!trimmed || trimmed === '/') return '';
  if (trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
};

const envSchema = z.object({
  NEXT_PUBLIC_API_URL: z.preprocess(
    normalizeUrl,
    z.string().default('http://localhost:4000'),
  ),
});

export type FrontendEnv = z.infer<typeof envSchema>;

export function getFrontendEnv(): FrontendEnv {
  return envSchema.parse({
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  });
}
