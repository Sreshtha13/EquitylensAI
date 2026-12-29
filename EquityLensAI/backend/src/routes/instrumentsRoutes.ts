import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import {
  listInstrumentsQuerySchema,
  instrumentIdParamsSchema,
  instrumentExchangeQuerySchema,
  instrumentHistoricalQuerySchema,
  instrumentNewsQuerySchema,
} from '../validation/instruments.js';
import {
  listInstruments,
  getInstrument,
  getInstrumentQuote,
  getInstrumentHistoricalPrices,
  getInstrumentObservations,
  getInstrumentFinancialStatements,
  getInstrumentMetrics,
  getInstrumentNews,
  getInstrumentAnnouncements,
  getInstrumentShareholding,
  getInstrumentCorporateActions,
  enqueueInstrumentHistoricalBackfill,
} from '../controllers/instrumentsController.js';

export const instrumentsRouter = Router();

instrumentsRouter.get('/', validate({ query: listInstrumentsQuerySchema }), listInstruments);

instrumentsRouter.get(
  '/:id',
  validate({ params: instrumentIdParamsSchema, query: instrumentExchangeQuerySchema }),
  getInstrument,
);

instrumentsRouter.get(
  '/:id/quote',
  validate({ params: instrumentIdParamsSchema, query: instrumentExchangeQuerySchema }),
  getInstrumentQuote,
);

instrumentsRouter.get(
  '/:id/historical-prices',
  validate({
    params: instrumentIdParamsSchema,
    query: instrumentHistoricalQuerySchema,
  }),
  getInstrumentHistoricalPrices,
);

instrumentsRouter.get(
  '/:id/observations',
  validate({
    params: instrumentIdParamsSchema,
    query: instrumentHistoricalQuerySchema,
  }),
  getInstrumentObservations,
);

instrumentsRouter.get(
  '/:id/financial-statements',
  validate({ params: instrumentIdParamsSchema, query: instrumentExchangeQuerySchema }),
  getInstrumentFinancialStatements,
);

instrumentsRouter.get(
  '/:id/metrics',
  validate({ params: instrumentIdParamsSchema, query: instrumentExchangeQuerySchema }),
  getInstrumentMetrics,
);

instrumentsRouter.get(
  '/:id/news',
  validate({ params: instrumentIdParamsSchema, query: instrumentNewsQuerySchema }),
  getInstrumentNews,
);

instrumentsRouter.get(
  '/:id/announcements',
  validate({ params: instrumentIdParamsSchema, query: instrumentNewsQuerySchema }),
  getInstrumentAnnouncements,
);

instrumentsRouter.get(
  '/:id/shareholding',
  validate({ params: instrumentIdParamsSchema, query: instrumentExchangeQuerySchema }),
  getInstrumentShareholding,
);

instrumentsRouter.get(
  '/:id/corporate-actions',
  validate({ params: instrumentIdParamsSchema, query: instrumentExchangeQuerySchema }),
  getInstrumentCorporateActions,
);

instrumentsRouter.post(
  '/:id/ingest/historical-prices',
  requireAuth,
  requireAdmin,
  validate({ params: instrumentIdParamsSchema }),
  enqueueInstrumentHistoricalBackfill,
);