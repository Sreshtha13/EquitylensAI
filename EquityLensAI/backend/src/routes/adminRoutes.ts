import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import {
  listIngestionJobs,
  getIngestionJob,
  listDataQualityChecks,
  triggerStockMasterJob,
  getProviderHealthAdmin,
} from '../controllers/adminFinancialDataController.js';

export const adminRouter = Router();

adminRouter.use(requireAuth);

adminRouter.get('/ingestion/jobs', listIngestionJobs);
adminRouter.get('/ingestion/jobs/:id', getIngestionJob);
adminRouter.post('/ingestion/jobs/stock-master', triggerStockMasterJob);
adminRouter.get('/data-quality', listDataQualityChecks);
adminRouter.get('/providers/health', getProviderHealthAdmin);