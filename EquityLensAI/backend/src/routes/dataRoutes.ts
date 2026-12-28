import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { instrumentFreshnessParamsSchema } from '../validation/instruments.js';
import { listDataProviders, getInstrumentDataFreshness } from '../controllers/dataController.js';

export const dataRouter = Router();

dataRouter.get('/providers', listDataProviders);

dataRouter.get(
  '/freshness/:instrumentId',
  validate({ params: instrumentFreshnessParamsSchema }),
  getInstrumentDataFreshness,
);