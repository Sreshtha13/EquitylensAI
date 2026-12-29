import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { ingestionJobRepository } from '../modules/financial-data/repositories/ingestionJobRepository.js';
import { dataQualityService } from '../modules/financial-data/quality/data-quality.service.js';
import { financialDataJobProducer } from '../modules/financial-data/jobs/job-producer.service.js';
import { providerHealthService } from '../modules/financial-data/providers/provider-health.service.js';
import { AppError } from '../utils/appError.js';

export const listIngestionJobs = asyncHandler(async (req: Request, res: Response) => {
  const limit = Math.min(Number(req.query.limit ?? 50), 200);
  const jobs = await ingestionJobRepository.listRecent(limit);
  sendSuccess(res, { jobs });
});

export const getIngestionJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await ingestionJobRepository.getById(req.params.id!);
  if (!job) {
    throw new AppError('JOB_NOT_FOUND', 'Ingestion job not found', 404);
  }
  sendSuccess(res, job);
});

export const listDataQualityChecks = asyncHandler(async (req: Request, res: Response) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  const checks = await dataQualityService.listRecent(limit);
  sendSuccess(res, { checks });
});

export const triggerStockMasterJob = asyncHandler(async (_req: Request, res: Response) => {
  const job = await financialDataJobProducer.enqueueStockMasterSync();
  sendSuccess(res, { job }, 202);
});

export const getProviderHealthAdmin = asyncHandler(async (_req: Request, res: Response) => {
  const health = await providerHealthService.aggregateHealth();
  sendSuccess(res, { providers: health });
});

export const triggerEodBatchJob = asyncHandler(async (req: Request, res: Response) => {
  const daysBack = Number(req.body?.daysBack ?? 5);
  const batchSize = Number(req.body?.batchSize ?? 25);
  const job = await financialDataJobProducer.enqueueEodBatch(daysBack, batchSize);
  sendSuccess(res, { job }, 202);
});