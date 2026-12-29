import { z } from 'zod';
import { CANDLE_INTERVALS } from '@equitylensai/shared';

export const instrumentIdParamsSchema = z.object({
  id: z.string().uuid('Invalid instrument id'),
});

export const instrumentFreshnessParamsSchema = z.object({
  instrumentId: z.string().uuid('Invalid instrument id'),
});

export const listInstrumentsQuerySchema = z.object({
  q: z.string().trim().min(1, 'Search query is required').max(50),
  exchange: z.string().trim().toUpperCase().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const instrumentExchangeQuerySchema = z.object({
  exchange: z.string().trim().toUpperCase().optional(),
});

export const instrumentHistoricalQuerySchema = z.object({
  exchange: z.string().trim().toUpperCase().optional(),
  adjustCorporateActions: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  interval: z.enum(CANDLE_INTERVALS).default('ONE_DAY'),
  from: z
    .string()
    .trim()
    .default(() => {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      return d.toISOString();
    }),
  to: z
    .string()
    .trim()
    .default(() => new Date().toISOString()),
});

export const instrumentNewsQuerySchema = z.object({
  exchange: z.string().trim().toUpperCase().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  page: z.coerce.number().int().min(1).optional(),
});