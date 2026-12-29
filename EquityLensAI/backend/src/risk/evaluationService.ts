import type { RedFlag } from '@equitylensai/shared';
import { financialService } from '../financial/financialService.js';
import { valuationHistoryService } from '../financial/valuationHistoryService.js';
import { newsService } from '../news/services/newsService.js';
import { redFlagEngine } from './engine.js';
import { riskRepository } from './repository.js';
import { AppError } from '../utils/appError.js';

async function persistOrReturn(flags: Awaited<ReturnType<typeof riskRepository.persistEvaluation>>) {
  try {
    return await riskRepository.persistEvaluation(flags);
  } catch (error) {
    if (
      error instanceof AppError &&
      (error.code === 'DATABASE_NOT_CONFIGURED' ||
        error.code === 'PERSISTENCE_FAILED' ||
        error.code === 'DATABASE_UNAVAILABLE')
    ) {
      return flags;
    }
    throw error;
  }
}

async function loadAnnouncements(symbol: string, exchange: string) {
  const items: Array<{ id: string; title: string; category: string; publishedAt: string }> = [];
  for (let page = 1; page <= 5; page += 1) {
    try {
      const feed = await newsService.getStockAnnouncements(symbol, exchange, { limit: 50, page });
      for (const item of feed.items ?? []) {
        items.push({
          id: item.id,
          title: item.title,
          category: item.category,
          publishedAt: item.publishedAt,
        });
      }
      if ((feed.items ?? []).length < 50) break;
    } catch {
      break;
    }
  }
  return items;
}

export class RedFlagEvaluationService {
  async evaluate(symbol: string, exchange = 'NSE'): Promise<RedFlag[]> {
    const cleanSymbol = symbol.trim().toUpperCase();
    const cleanExchange = exchange.trim().toUpperCase();
    const analysis = await financialService.getFinancialAnalysis({
      symbol: cleanSymbol,
      exchange: cleanExchange,
      annualPeriods: 5,
      period: 'annual',
    });
    const announcements = await loadAnnouncements(cleanSymbol, cleanExchange);
    let valuationHistory = null;
    try {
      valuationHistory = (await valuationHistoryService.getHistory(cleanSymbol, cleanExchange, 5)).points;
    } catch {
      valuationHistory = null;
    }
    const flags = redFlagEngine.evaluate(
      { analysis, announcements, valuationHistory },
      cleanExchange,
    );
    return persistOrReturn(flags);
  }
}

export const redFlagEvaluationService = new RedFlagEvaluationService();
