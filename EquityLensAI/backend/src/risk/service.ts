import type { RedFlag, RedFlagSummary } from '@equitylensai/shared';
import { redFlagEvaluationService } from './evaluationService.js';
import { redFlagExplanationService } from './explanation.js';
import { riskRepository } from './repository.js';
import { AppError } from '../utils/appError.js';

export class RiskService {
  async evaluate(symbol: string, exchange = 'NSE'): Promise<RedFlag[]> {
    return redFlagEvaluationService.evaluate(symbol, exchange);
  }

  async getCompany(symbol: string, exchange = 'NSE'): Promise<RedFlagSummary> {
    const cleanSymbol = symbol.trim().toUpperCase();
    const cleanExchange = exchange.trim().toUpperCase();
    let flags: Awaited<ReturnType<typeof riskRepository.listCompany>> = [];
    try {
      flags = await riskRepository.listCompany(cleanSymbol, cleanExchange);
    } catch (error) {
      if (
        !(
          error instanceof AppError &&
          (error.code === 'DATABASE_NOT_CONFIGURED' ||
            error.code === 'PERSISTENCE_FAILED' ||
            error.code === 'DATABASE_UNAVAILABLE')
        )
      ) {
        throw error;
      }
    }
    if (flags.length === 0) {
      flags = await this.evaluate(cleanSymbol, cleanExchange);
    }
    const active = flags.filter((flag) => flag.status === 'active');
    const unavailable = flags.filter((flag) => flag.status === 'unavailable');
    const severityRank: Record<string, number> = {
      critical: 4,
      elevated: 3,
      watch: 2,
      info: 1,
      unavailable: 0,
    };
    const highest = active
      .map((flag) => flag.severity)
      .sort((a, b) => (severityRank[b] ?? 0) - (severityRank[a] ?? 0))[0] ?? null;
    return {
      symbol: cleanSymbol,
      exchange: cleanExchange,
      activeCount: active.length,
      unavailableCount: unavailable.length,
      highestSeverity: highest,
      flags,
      evaluatedAt: flags[0]?.lastEvaluatedAt ?? null,
    };
  }

  async explain(symbol: string, exchange = 'NSE') {
    return redFlagExplanationService.explain(await this.getCompany(symbol, exchange));
  }

  async history(symbol: string, exchange = 'NSE'): Promise<RedFlag[]> {
    try {
      return await riskRepository.listCompany(
        symbol.trim().toUpperCase(),
        exchange.trim().toUpperCase(),
        true,
      );
    } catch (error) {
      if (
        error instanceof AppError &&
        (error.code === 'DATABASE_NOT_CONFIGURED' ||
          error.code === 'PERSISTENCE_FAILED' ||
          error.code === 'DATABASE_UNAVAILABLE')
      ) {
        return this.evaluate(symbol, exchange);
      }
      throw error;
    }
  }

  async getFlag(flagId: string): Promise<RedFlag | null> {
    return riskRepository.getById(flagId);
  }
}

export const riskService = new RiskService();
