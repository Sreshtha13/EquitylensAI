import type { Request, Response, NextFunction } from 'express';
import { marketIntelligenceService } from '../market/marketIntelligenceService.js';
import { marketService } from '../market/marketService.js';
import { getBenchmarkHistory } from '../market/benchmarkHistoryService.js';
import { sendSuccess } from '../utils/response.js';
import type { Market } from '../market/types.js';

export async function getMarketOverview(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const market = (req.query.market as Market) || 'nse';
    const overview = await marketIntelligenceService.getEnrichedOverview(market);
    sendSuccess(res, overview);
  } catch (err) {
    next(err);
  }
}

export function listProviders(_req: Request, res: Response, _next: NextFunction): void {
  const providers = marketService.listProviders();
  sendSuccess(res, { providers });
}

export async function getMarketBenchmarkHistory(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const exchange = typeof req.query.exchange === 'string' ? req.query.exchange : 'NSE';
    const from =
      typeof req.query.from === 'string'
        ? req.query.from
        : new Date(Date.now() - 365 * 86400000).toISOString();
    const to = typeof req.query.to === 'string' ? req.query.to : new Date().toISOString();
    const history = await getBenchmarkHistory({ exchange, from, to });
    sendSuccess(res, history);
  } catch (err) {
    next(err);
  }
}
