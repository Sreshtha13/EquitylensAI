import type {
  Portfolio,
  PortfolioPerformanceRange,
  PortfolioTwrResult,
  PortfolioXirrResult,
} from '@equitylensai/shared';
import { portfolioRepository } from '../repositories/portfolioRepository.js';
import { portfolioPerformanceService } from './portfolioPerformanceService.js';
import { portfolioValuationService } from './portfolioValuationService.js';
import { portfolioAllocationService } from './portfolioAllocationService.js';
import { buildXirrCashFlowsFromTransactions, externalCashFlowForDate } from '../performance/portfolioCashFlows.js';
import { computeXirr } from '../performance/xirrEngine.js';
import { computeTwr, type TwrValuationPoint } from '../performance/twrEngine.js';
import { brokerAccountService } from './brokerAccountService.js';
import { indianCapitalGainsService } from './indianCapitalGainsService.js';
import { dividendTrackingService } from './dividendTrackingService.js';
import { portfolioRiskService } from './portfolioRiskService.js';
import { portfolioAccountingService } from './portfolioAccountingService.js';
import { AppError } from '../../utils/appError.js';
import { randomUUID } from 'node:crypto';
import { phase5PortfolioRepository } from '../repositories/phase5PortfolioRepository.js';

export class PortfolioIntelligenceService {
  async getXirr(userId: string, portfolioId: string): Promise<PortfolioXirrResult> {
    const portfolio = await this.requirePortfolio(userId, portfolioId);
    const transactions = await portfolioRepository.getAllTransactionsForPortfolio(portfolioId);
    const { summary } = await portfolioValuationService.evaluatePortfolio(portfolio, transactions);

    const flows = buildXirrCashFlowsFromTransactions(transactions);
    const terminal =
      summary.totalPortfolioValue !== null && summary.totalPortfolioValue > 0
        ? summary.totalPortfolioValue
        : null;
    const result = computeXirr(flows, terminal);

    const payload: PortfolioXirrResult = {
      portfolioId,
      status: result.status,
      xirrPercent: result.xirrPercent,
      cashFlowCount: result.cashFlowCount,
      firstFlowDate: result.firstFlowDate,
      lastFlowDate: result.lastFlowDate,
      terminalValueIncluded: terminal !== null,
      calculationDate: new Date().toISOString(),
    };
    if (result.message) payload.message = result.message;
    return payload;
  }

  async getTwr(
    userId: string,
    portfolioId: string,
    timeRange: PortfolioPerformanceRange = '1Y',
  ): Promise<PortfolioTwrResult> {
    const portfolio = await this.requirePortfolio(userId, portfolioId);
    const transactions = await portfolioRepository.getAllTransactionsForPortfolio(portfolioId);
    const perf = await portfolioPerformanceService.computePerformance(portfolio, transactions, timeRange);

    const points: TwrValuationPoint[] = perf.history.map((h) => ({
      date: h.date,
      totalValue: h.portfolioValue,
      externalCashFlow: externalCashFlowForDate(transactions, h.date),
    }));

    const twr = computeTwr(points);

    return {
      portfolioId,
      timeRange,
      status: twr.status,
      twrPercent: twr.twrPercent,
      linkedPeriodCount: twr.linkedPeriodCount,
      coveragePercent: twr.coveragePercent,
      calculationNotes: [...twr.calculationNotes, ...perf.calculationNotes],
    };
  }

  async getRisk(userId: string, portfolioId: string) {
    const portfolio = await this.requirePortfolio(userId, portfolioId);
    const transactions = await portfolioRepository.getAllTransactionsForPortfolio(portfolioId);
    const { holdings, summary } = await portfolioValuationService.evaluatePortfolio(portfolio, transactions);
    const allocation = await portfolioAllocationService.computeAllocation(holdings, summary);

    const perf = await portfolioPerformanceService.computePerformance(portfolio, transactions, '1Y');
    const returns: number[] = [];
    for (let i = 1; i < perf.history.length; i++) {
      const prev = perf.history[i - 1]!.portfolioValue;
      const cur = perf.history[i]!.portfolioValue;
      if (prev > 0) returns.push(cur / prev - 1);
    }

    const risk = await portfolioRiskService.analyze(holdings, summary, allocation, returns);
    const brokers = await brokerAccountService.consolidateHoldings(holdings, transactions);
    const brokerExposure = brokers.byBroker.map((b) => {
      const val = b.holdings.reduce((s, h) => s + h.costBasis, 0);
      const total = summary.totalCostBasis || 1;
      return {
        brokerName: b.brokerName,
        percentage: Number(((val / total) * 100).toFixed(1)),
      };
    });
    return { ...risk, brokerExposure };
  }

  async getCapitalGains(userId: string, portfolioId: string, financialYear?: string) {
    await this.requirePortfolio(userId, portfolioId);
    const transactions = await portfolioRepository.getAllTransactionsForPortfolio(portfolioId);
    return indianCapitalGainsService.computeReport(transactions, financialYear);
  }

  async getTaxLots(userId: string, portfolioId: string) {
    await this.requirePortfolio(userId, portfolioId);
    const transactions = await portfolioRepository.getAllTransactionsForPortfolio(portfolioId);
    return { lots: indianCapitalGainsService.getTaxLots(transactions) };
  }

  async getDividends(userId: string, portfolioId: string) {
    await this.requirePortfolio(userId, portfolioId);
    const transactions = await portfolioRepository.getAllTransactionsForPortfolio(portfolioId);
    return dividendTrackingService.summarizeIncome(userId, portfolioId, transactions);
  }

  async getConsolidatedHoldings(userId: string, portfolioId: string) {
    const portfolio = await this.requirePortfolio(userId, portfolioId);
    const transactions = await portfolioRepository.getAllTransactionsForPortfolio(portfolioId);
    const { holdings } = await portfolioValuationService.evaluatePortfolio(portfolio, transactions);
    return brokerAccountService.consolidateHoldings(holdings, transactions);
  }

  async reconcileImport(userId: string, portfolioId: string) {
    const portfolio = await this.requirePortfolio(userId, portfolioId);
    const transactions = await portfolioRepository.getAllTransactionsForPortfolio(portfolioId);
    const ledger = portfolioAccountingService.reconstructLedger(transactions);
    const { holdings } = await portfolioValuationService.evaluatePortfolio(portfolio, transactions);

    const issues: string[] = [];
    for (const [key, pos] of ledger.positions.entries()) {
      const h = holdings.find((x) => `${x.symbol}:${x.exchange}` === key);
      if (!h) issues.push(`Ledger position ${key} not in valued holdings`);
      else if (Math.abs(h.quantity - pos.quantity) > 0.01) {
        issues.push(`Quantity mismatch ${key}: ledger ${pos.quantity} vs holdings ${h.quantity}`);
      }
    }

    const batch = {
      id: randomUUID(),
      userId,
      portfolioId,
      brokerAccountId: null,
      status: issues.length ? ('preview' as const) : ('reconciled' as const),
      fileName: null,
      totalRows: transactions.length,
      validRows: transactions.length,
      reconciliation: { issues, holdingsCount: holdings.length },
      createdAt: new Date().toISOString(),
    };

    await phase5PortfolioRepository.saveImportBatch(batch);
    return { status: batch.status, issues, holdingsCount: holdings.length };
  }

  private async requirePortfolio(userId: string, portfolioId: string): Promise<Portfolio> {
    const portfolio = await portfolioRepository.getById(portfolioId, userId);
    if (!portfolio) throw new AppError('PORTFOLIO_NOT_FOUND', 'Portfolio not found', 404);
    return portfolio;
  }
}

export const portfolioIntelligenceService = new PortfolioIntelligenceService();