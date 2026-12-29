import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { sendSuccess } from '../utils/response.js';
import { valuationStudioService } from '../valuation/service.js';

export const valuationRouter = Router();

function routeParam(value: string | string[] | undefined): string {
  if (typeof value === 'string' && value.length > 0) return value;
  throw new Error('Missing route parameter');
}

valuationRouter.get(
  '/company/:companyId/financial-inputs',
  asyncHandler(async (req, res) => {
    const companyId = decodeURIComponent(routeParam(req.params.companyId)).toUpperCase();
    const [symbol, exchange] = companyId.includes(':')
      ? companyId.split(':').reverse()
      : [companyId, String(req.query.exchange ?? 'NSE')];
    sendSuccess(
      res,
      await valuationStudioService.financialInputs(symbol ?? companyId, exchange ?? 'NSE'),
    );
  }),
);

valuationRouter.use(asyncHandler(requireAuth));

const createSchema = z
  .object({
    symbol: z.string().trim().min(1).max(30),
    exchange: z.string().trim().min(1).max(10).optional(),
    name: z.string().trim().min(1).max(160).optional(),
    method: z.enum(['dcf', 'pe', 'pb', 'ev_ebitda', 'peers']).optional(),
  })
  .strict();

valuationRouter.get(
  '/models',
  asyncHandler(async (req, res) => {
    sendSuccess(res, { models: await valuationStudioService.list(req.user!.id) });
  }),
);

valuationRouter.post(
  '/models',
  validate({ body: createSchema }),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await valuationStudioService.create(req.user!.id, req.body), 201);
  }),
);

valuationRouter.get(
  '/models/:id',
  asyncHandler(async (req, res) => {
    sendSuccess(res, await valuationStudioService.get(req.user!.id, routeParam(req.params.id)));
  }),
);

valuationRouter.patch(
  '/models/:id',
  validate({
    body: z
      .object({
        name: z.string().trim().min(1).max(160).optional(),
        method: z.enum(['dcf', 'pe', 'pb', 'ev_ebitda', 'peers']).optional(),
        assumptions: z.record(z.unknown()).optional(),
      })
      .strict(),
  }),
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await valuationStudioService.update(req.user!.id, routeParam(req.params.id), req.body),
    );
  }),
);

valuationRouter.post(
  '/models/:id/reproduce',
  asyncHandler(async (req, res) => {
    sendSuccess(res, await valuationStudioService.reproduce(req.user!.id, routeParam(req.params.id)));
  }),
);

valuationRouter.post(
  '/models/:id/calculate',
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await valuationStudioService.calculate(req.user!.id, routeParam(req.params.id), req.body?.assumptions),
    );
  }),
);

valuationRouter.post(
  '/models/:id/scenarios',
  asyncHandler(async (req, res) => {
    sendSuccess(res, await valuationStudioService.scenarios(req.user!.id, routeParam(req.params.id)));
  }),
);

valuationRouter.post(
  '/models/:id/sensitivity',
  asyncHandler(async (req, res) => {
    sendSuccess(res, await valuationStudioService.sensitivity(req.user!.id, routeParam(req.params.id)));
  }),
);

valuationRouter.post(
  '/models/:id/duplicate',
  asyncHandler(async (req, res) => {
    sendSuccess(res, await valuationStudioService.duplicate(req.user!.id, routeParam(req.params.id)), 201);
  }),
);

valuationRouter.delete(
  '/models/:id',
  asyncHandler(async (req, res) => {
    await valuationStudioService.remove(req.user!.id, routeParam(req.params.id));
    sendSuccess(res, { deleted: true });
  }),
);

valuationRouter.get(
  '/company/:companyId/peers',
  asyncHandler(async (req, res) => {
    const companyId = decodeURIComponent(routeParam(req.params.companyId)).toUpperCase();
    const include = typeof req.query.include === 'string' ? req.query.include.split(',') : [];
    const exclude = typeof req.query.exclude === 'string' ? req.query.exclude.split(',') : [];
    sendSuccess(res, await valuationStudioService.peers(companyId, String(req.query.exchange ?? 'NSE'), include, exclude));
  }),
);
