import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  searchInstrumentsQuerySchema,
  quoteParamsSchema,
  quoteQuerySchema,
  historicalParamsSchema,
  historicalQuerySchema,
} from '../validation/market.js';
import {
  searchStocks,
  getStockQuote,
  getStockHistorical,
  getStockProfile,
  getStockPerformance,
  getStockShareholding,
  getStockCorporateActions,
  resolveStock,
  triggerIngestion,
  getIngestStatus,
} from '../controllers/stocksController.js';

import {
  stockNewsParamsSchema,
  stockNewsQuerySchema,
  stockAnnouncementsQuerySchema,
} from '../validation/news.js';
import { getStockNews, getStockAnnouncements } from '../controllers/newsController.js';

export const stocksRouter = Router();

stocksRouter.get('/search', validate({ query: searchInstrumentsQuerySchema }), searchStocks);

stocksRouter.get(
  '/:symbol/quote',
  validate({ params: quoteParamsSchema, query: quoteQuerySchema }),
  getStockQuote,
);

stocksRouter.get(
  '/:symbol/profile',
  validate({ params: quoteParamsSchema, query: quoteQuerySchema }),
  getStockProfile,
);

stocksRouter.get(
  '/:symbol/performance',
  validate({ params: quoteParamsSchema, query: quoteQuerySchema }),
  getStockPerformance,
);

stocksRouter.get(
  '/:symbol/shareholding',
  validate({ params: quoteParamsSchema, query: quoteQuerySchema }),
  getStockShareholding,
);

stocksRouter.get(
  '/:symbol/corporate-actions',
  validate({ params: quoteParamsSchema, query: quoteQuerySchema }),
  getStockCorporateActions,
);

stocksRouter.get(
  '/:symbol/news',
  validate({ params: stockNewsParamsSchema, query: stockNewsQuerySchema }),
  getStockNews,
);

stocksRouter.get(
  '/:symbol/announcements',
  validate({ params: stockNewsParamsSchema, query: stockAnnouncementsQuerySchema }),
  getStockAnnouncements,
);

stocksRouter.get(
  '/:symbol/resolve',
  validate({ params: quoteParamsSchema, query: quoteQuerySchema }),
  resolveStock,
);

stocksRouter.get(
  '/:symbol',
  validate({ params: quoteParamsSchema, query: quoteQuerySchema }),
  getStockQuote,
);

stocksRouter.get(
  '/:symbol/history',
  validate({ params: historicalParamsSchema, query: historicalQuerySchema }),
  getStockHistorical,
);

stocksRouter.post('/ingest', asyncHandler(requireAuth), requireAdmin, triggerIngestion);
stocksRouter.get('/ingest/status', getIngestStatus);
