import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { AppError } from '../utils/appError.js';
import { riskService } from '../risk/service.js';
import { instrumentRepository } from '../market/instruments/repository.js';

export const riskRouter = Router();

function routeParam(value: string | string[] | undefined): string {
  if (typeof value === 'string' && value.length > 0) return value;
  throw new AppError('VALIDATION_ERROR', 'Missing route parameter.', 400);
}

function parseCompanyId(companyId: string): { symbol: string; exchange: string } {
  const decoded = decodeURIComponent(companyId).toUpperCase();
  if (decoded.includes(':')) {
    const [exchange, symbol] = decoded.split(':');
    return { exchange: exchange || 'NSE', symbol: symbol || decoded };
  }
  if (decoded.includes('.')) {
    const [symbol, exchange] = decoded.split('.');
    return { symbol: symbol || decoded, exchange: exchange || 'NSE' };
  }
  return { symbol: decoded, exchange: 'NSE' };
}

riskRouter.get(
  '/company/:companyId',
  asyncHandler(async (req, res) => {
    const { symbol, exchange } = parseCompanyId(routeParam(req.params.companyId));
    if (!instrumentRepository.getBySymbol(symbol, exchange) && !instrumentRepository.getBySymbol(symbol)) {
      throw new AppError('INSTRUMENT_NOT_FOUND', `No supported instrument found for ${symbol}.`, 404);
    }
    sendSuccess(res, await riskService.getCompany(symbol, exchange));
  }),
);

riskRouter.get(
  '/company/:companyId/history',
  asyncHandler(async (req, res) => {
    const { symbol, exchange } = parseCompanyId(routeParam(req.params.companyId));
    sendSuccess(res, { flags: await riskService.history(symbol, exchange) });
  }),
);

riskRouter.get(
  '/company/:companyId/summary',
  asyncHandler(async (req, res) => {
    const { symbol, exchange } = parseCompanyId(routeParam(req.params.companyId));
    const summary = await riskService.getCompany(symbol, exchange);
    sendSuccess(res, {
      symbol: summary.symbol,
      exchange: summary.exchange,
      activeCount: summary.activeCount,
      unavailableCount: summary.unavailableCount,
      highestSeverity: summary.highestSeverity,
      evaluatedAt: summary.evaluatedAt,
    });
  }),
);

riskRouter.get(
  '/flags/:flagId',
  asyncHandler(async (req, res) => {
    const flag = await riskService.getFlag(routeParam(req.params.flagId));
    if (!flag) throw new AppError('NOT_FOUND', 'Red flag not found', 404);
    sendSuccess(res, flag);
  }),
);

riskRouter.post(
  '/company/:companyId/evaluate',
  asyncHandler(async (req, res) => {
    const { symbol, exchange } = parseCompanyId(routeParam(req.params.companyId));
    sendSuccess(res, { flags: await riskService.evaluate(symbol, exchange) });
  }),
);
