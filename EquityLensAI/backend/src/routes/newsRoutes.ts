import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { newsQuerySchema, newsParamsSchema } from '../validation/news.js';
import {
  getMarketNews,
  getNewsDetail,
  summarizeNews,
  triggerNewsIngestion,
  getNewsIngestStatus,
} from '../controllers/newsController.js';

export const newsRouter = Router();

newsRouter.get('/', validate({ query: newsQuerySchema }), getMarketNews);
newsRouter.get('/status', getNewsIngestStatus);
newsRouter.post('/ingest', asyncHandler(requireAuth), requireAdmin, triggerNewsIngestion);
newsRouter.get('/:newsId', validate({ params: newsParamsSchema }), getNewsDetail);
newsRouter.get('/:newsId/summarize', validate({ params: newsParamsSchema }), summarizeNews);
