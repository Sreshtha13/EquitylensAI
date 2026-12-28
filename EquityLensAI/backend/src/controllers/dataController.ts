import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { dataProviderRepository } from '../modules/financial-data/repositories/dataProviderRepository.js';
import { providerHealthService } from '../modules/financial-data/providers/provider-health.service.js';
import { dataFreshnessService } from '../modules/financial-data/services/dataFreshnessService.js';

export const listDataProviders = asyncHandler(async (_req: Request, res: Response) => {
  const [payload, health] = await Promise.all([
    dataProviderRepository.listWithMarketStatus(),
    providerHealthService.aggregateHealth(),
  ]);
  sendSuccess(res, { ...payload, health });
});

export const getInstrumentDataFreshness = asyncHandler(async (req: Request, res: Response) => {
  const snapshot = await dataFreshnessService.getInstrumentFreshness(req.params.instrumentId!);
  sendSuccess(res, snapshot);
});