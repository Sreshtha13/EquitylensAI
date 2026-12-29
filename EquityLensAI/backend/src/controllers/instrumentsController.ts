import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { instrumentDataService } from '../modules/financial-data/services/instrumentDataService.js';
import type { CandleInterval } from '../market/types.js';
import { financialService } from '../financial/financialService.js';
import { canonicalInstrumentRepository } from '../modules/financial-data/repositories/canonicalInstrumentRepository.js';
import { corporateActionService } from '../modules/financial-data/services/corporateActionService.js';
import { shareholdingService } from '../modules/financial-data/services/shareholdingService.js';
import { financialDataJobProducer } from '../modules/financial-data/jobs/job-producer.service.js';
import { financialStatementRepository } from '../modules/financial-data/repositories/financialStatementRepository.js';

export const listInstruments = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query.q as string;
  const exchange = req.query.exchange as string | undefined;
  const limit = Number(req.query.limit ?? 20);
  const offset = Number(req.query.offset ?? 0);

  const result = await instrumentDataService.searchInstruments({ q, exchange, limit, offset });
  sendSuccess(res, {
    query: q,
    offset,
    limit,
    total: result.total,
    items: result.items,
  });
});

export const getInstrument = asyncHandler(async (req: Request, res: Response) => {
  const instrument = await instrumentDataService.getInstrument(req.params.id!);
  sendSuccess(res, instrument);
});

export const getInstrumentQuote = asyncHandler(async (req: Request, res: Response) => {
  const quote = await instrumentDataService.getQuote(
    req.params.id!,
    req.query.exchange as string | undefined,
  );
  sendSuccess(res, quote);
});

export const getInstrumentHistoricalPrices = asyncHandler(async (req: Request, res: Response) => {
  const history = await instrumentDataService.getHistoricalPrices(req.params.id!, {
    exchange: req.query.exchange as string | undefined,
    interval: (req.query.interval as CandleInterval) || 'ONE_DAY',
    from: req.query.from as string,
    to: req.query.to as string,
    adjustCorporateActions: Boolean(req.query.adjustCorporateActions),
  });
  sendSuccess(res, history);
});

export const getInstrumentObservations = asyncHandler(async (req: Request, res: Response) => {
  const history = await instrumentDataService.getHistoricalPrices(req.params.id!, {
    exchange: req.query.exchange as string | undefined,
    interval: 'ONE_DAY',
    from: req.query.from as string,
    to: req.query.to as string,
    adjustCorporateActions: Boolean(req.query.adjustCorporateActions),
  });
  sendSuccess(res, {
    instrumentId: req.params.id,
    observationType: 'eod',
    timeframe: '1d',
    candles: history.candles,
    source: history.source,
    retrievedAt: history.retrievedAt,
    ...(history.priceAdjustment !== undefined ? { priceAdjustment: history.priceAdjustment } : {}),
  });
});

export const getInstrumentFinancialStatements = asyncHandler(async (req: Request, res: Response) => {
  const data = await instrumentDataService.getFinancialStatements(
    req.params.id!,
    req.query.exchange as string | undefined,
  );
  sendSuccess(res, data);
});

export const getInstrumentMetrics = asyncHandler(async (req: Request, res: Response) => {
  const instrument = await instrumentDataService.getInstrument(req.params.id!);
  const listing = canonicalInstrumentRepository.pickListing(
    instrument,
    req.query.exchange as string | undefined,
  );
  const [analysis, storedMetrics] = await Promise.all([
    financialService.getFinancialAnalysis({
      symbol: listing.tradingSymbol,
      exchange: listing.exchange,
    }),
    financialStatementRepository.listMetrics(instrument.id),
  ]);
  sendSuccess(res, {
    instrumentId: instrument.id,
    exchange: listing.exchange,
    symbol: listing.tradingSymbol,
    storedMetrics,
    profitability: analysis.profitability,
    liquidity: analysis.liquidity,
    leverage: analysis.leverage,
    cashFlow: analysis.cashFlow,
    growth: analysis.growth,
    valuation: analysis.valuation,
    healthScore: analysis.healthScore,
    source: analysis.source,
    retrievedAt: analysis.retrievedAt,
    isStale: analysis.isStale,
  });
});

export const getInstrumentNews = asyncHandler(async (req: Request, res: Response) => {
  const result = await instrumentDataService.getStockNews(req.params.id!, req.query.exchange as string | undefined, {
    limit: req.query.limit ? Number(req.query.limit) : undefined,
    page: req.query.page ? Number(req.query.page) : undefined,
  });
  sendSuccess(res, result);
});

export const getInstrumentShareholding = asyncHandler(async (req: Request, res: Response) => {
  const data = await shareholdingService.getShareholding(
    req.params.id!,
    req.query.exchange as string | undefined,
  );
  sendSuccess(res, data);
});

export const getInstrumentCorporateActions = asyncHandler(async (req: Request, res: Response) => {
  const items = await corporateActionService.listForInstrument(req.params.id!);
  sendSuccess(res, { instrumentId: req.params.id, items });
});

export const enqueueInstrumentHistoricalBackfill = asyncHandler(async (req: Request, res: Response) => {
  const from = (req.body as { from?: string }).from ?? new Date(Date.now() - 365 * 86400000).toISOString();
  const to = (req.body as { to?: string }).to ?? new Date().toISOString();
  const exchange = (req.body as { exchange?: string }).exchange;
  const job = await financialDataJobProducer.enqueueHistoricalBackfill({
    instrumentId: req.params.id!,
    from,
    to,
    ...(exchange ? { exchange } : {}),
  });
  sendSuccess(res, { job }, 202);
});

export const getInstrumentAnnouncements = asyncHandler(async (req: Request, res: Response) => {
  const result = await instrumentDataService.getStockAnnouncements(
    req.params.id!,
    req.query.exchange as string | undefined,
    {
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
    },
  );
  sendSuccess(res, result);
});