import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import {
  listIngestionJobs,
  getIngestionJob,
  listDataQualityChecks,
  triggerStockMasterJob,
  getProviderHealthAdmin,
  triggerEodBatchJob,
} from '../controllers/adminFinancialDataController.js';

export const adminRouter = Router();

adminRouter.use(requireAuth);
adminRouter.use(requireAdmin);

adminRouter.get('/ingestion/jobs', listIngestionJobs);
adminRouter.get('/ingestion/jobs/:id', getIngestionJob);
adminRouter.post('/ingestion/jobs/stock-master', triggerStockMasterJob);
adminRouter.post('/ingestion/jobs/eod-batch', triggerEodBatchJob);
adminRouter.get('/data-quality', listDataQualityChecks);
adminRouter.get('/providers/health', getProviderHealthAdmin);