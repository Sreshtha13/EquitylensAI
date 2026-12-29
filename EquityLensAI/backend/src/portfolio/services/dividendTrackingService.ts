import { randomUUID } from 'node:crypto';
import type { DividendEvent, DividendReceipt, PortfolioTransaction } from '@equitylensai/shared';
import { phase5PortfolioRepository } from '../repositories/phase5PortfolioRepository.js';
import { corporateActionService } from '../../modules/financial-data/services/corporateActionService.js';

export class DividendTrackingService {
  async syncEventsFromCorporateActions(symbol: string, exchange: string): Promise<DividendEvent[]> {
    const actions = await corporateActionService.listForSymbol(symbol, exchange);
    const saved: DividendEvent[] = [];

    for (const item of actions.items) {
      if (item.actionType !== 'dividend') continue;
      const event: DividendEvent = {
        id: randomUUID(),
        instrumentId: actions.instrumentId,
        symbol: symbol.toUpperCase(),
        exchange,
        status: item.exDate ? 'ex_dividend' : 'announced',
        dividendPerShare: item.amountPerShare,
        exDate: item.exDate,
        recordDate: item.recordDate,
        paymentDate: item.effectiveDate,
        currency: item.currency || 'INR',
        sourceProvider: actions.source,
        sourceReference: item.id || `${symbol}-${item.exDate ?? item.announcementDate}`,
        ingestedAt: new Date().toISOString(),
      };
      await phase5PortfolioRepository.upsertDividendEvent(event);
      saved.push(event);
    }

    return saved;
  }

  async listUpcoming(symbol?: string, exchange?: string): Promise<DividendEvent[]> {
    const today = new Date().toISOString().split('T')[0]!;
    const events = await phase5PortfolioRepository.listDividendEvents(symbol, exchange);
    return events.filter((e) => e.exDate && e.exDate >= today);
  }

  buildReceiptsFromLedger(
    userId: string,
    portfolioId: string,
    transactions: PortfolioTransaction[],
  ): DividendReceipt[] {
    return transactions
      .filter((t) => t.type === 'DIVIDEND' && t.symbol)
      .map((t) => ({
        id: randomUUID(),
        userId,
        portfolioId,
        transactionId: t.id,
        dividendEventId: null,
        symbol: t.symbol!,
        exchange: t.exchange || 'NSE',
        quantityEligible: t.quantity || 0,
        amountReceived: t.totalAmount || t.quantity * t.price || 0,
        receivedDate: t.tradeDate.split('T')[0]!,
        currency: t.currency,
        createdAt: t.createdAt,
      }));
  }

  async summarizeIncome(
    userId: string,
    portfolioId: string,
    transactions: PortfolioTransaction[],
  ): Promise<{
    totalReceived: number;
    bySymbol: Array<{ symbol: string; exchange: string; total: number }>;
    receipts: DividendReceipt[];
    upcoming: DividendEvent[];
  }> {
    const receipts = this.buildReceiptsFromLedger(userId, portfolioId, transactions);
    const totalReceived = receipts.reduce((s, r) => s + r.amountReceived, 0);
    const byMap = new Map<string, number>();
    for (const r of receipts) {
      const k = `${r.symbol}:${r.exchange}`;
      byMap.set(k, (byMap.get(k) ?? 0) + r.amountReceived);
    }
    const bySymbol = Array.from(byMap.entries()).map(([k, total]) => {
      const [symbol, exchange] = k.split(':');
      return { symbol: symbol!, exchange: exchange!, total: Number(total.toFixed(2)) };
    });
    const upcoming = await this.listUpcoming();
    return { totalReceived: Number(totalReceived.toFixed(2)), bySymbol, receipts, upcoming };
  }
}

export const dividendTrackingService = new DividendTrackingService();