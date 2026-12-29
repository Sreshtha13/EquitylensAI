import { randomUUID } from 'node:crypto';
import type { BrokerAccount, PortfolioHolding, PortfolioTransaction } from '@equitylensai/shared';
import { phase5PortfolioRepository } from '../repositories/phase5PortfolioRepository.js';
import { portfolioAccountingService } from './portfolioAccountingService.js';
import { AppError } from '../../utils/appError.js';

export class BrokerAccountService {
  async list(userId: string, portfolioId: string): Promise<BrokerAccount[]> {
    return phase5PortfolioRepository.listBrokers(userId, portfolioId);
  }

  async create(
    userId: string,
    portfolioId: string,
    data: {
      brokerName: string;
      accountLabel?: string | null;
      accountNumberMasked?: string | null;
      isPrimary?: boolean;
    },
  ): Promise<BrokerAccount> {
    const now = new Date().toISOString();
    const account: BrokerAccount = {
      id: randomUUID(),
      userId,
      portfolioId,
      brokerName: data.brokerName.trim(),
      accountLabel: data.accountLabel?.trim() || null,
      accountNumberMasked: data.accountNumberMasked?.trim() || null,
      isPrimary: Boolean(data.isPrimary),
      createdAt: now,
      updatedAt: now,
    };
    return phase5PortfolioRepository.createBroker(account);
  }

  async delete(userId: string, portfolioId: string, brokerId: string): Promise<void> {
    const brokers = await this.list(userId, portfolioId);
    if (!brokers.some((b) => b.id === brokerId)) {
      throw new AppError('BROKER_NOT_FOUND', 'Broker account not found', 404);
    }
    await phase5PortfolioRepository.deleteBroker(brokerId, userId);
  }

  consolidateHoldings(
    holdings: PortfolioHolding[],
    transactions: PortfolioTransaction[],
  ): {
    consolidated: PortfolioHolding[];
    byBroker: Array<{
      brokerAccountId: string | null;
      brokerName: string;
      holdings: Array<{ symbol: string; exchange: string; quantity: number; costBasis: number }>;
    }>;
  } {
    const ledger = portfolioAccountingService.reconstructLedger(transactions);
    const byBrokerMap = new Map<
      string,
      { brokerAccountId: string | null; brokerName: string; positions: Map<string, { qty: number; cost: number }> }
    >();

    const brokerLabel = (id: string | null | undefined) =>
      id ? `Broker ${id.slice(0, 8)}` : 'Unassigned';

    for (const tx of transactions) {
      if (!tx.symbol || (tx.type !== 'BUY' && tx.type !== 'SELL')) continue;
      const brokerId = tx.brokerAccountId ?? null;
      const key = brokerId ?? 'unassigned';
      if (!byBrokerMap.has(key)) {
        byBrokerMap.set(key, {
          brokerAccountId: brokerId,
          brokerName: brokerLabel(brokerId),
          positions: new Map(),
        });
      }
      const bucket = byBrokerMap.get(key)!;
      const symKey = `${tx.symbol}:${tx.exchange}`;
      const cur = bucket.positions.get(symKey) ?? { qty: 0, cost: 0 };
      if (tx.type === 'BUY') {
        const cost = tx.quantity * tx.price + (tx.fees || 0) + (tx.taxes || 0);
        cur.qty += tx.quantity;
        cur.cost += cost;
      } else {
        const sellRatio = tx.quantity / (cur.qty || 1);
        cur.cost -= sellRatio * cur.cost;
        cur.qty -= tx.quantity;
      }
      bucket.positions.set(symKey, cur);
    }

    const byBroker = Array.from(byBrokerMap.values()).map((b) => ({
      brokerAccountId: b.brokerAccountId,
      brokerName: b.brokerName,
      holdings: Array.from(b.positions.entries()).map(([k, v]) => {
        const [symbol, exchange] = k.split(':');
        return {
          symbol: symbol!,
          exchange: exchange!,
          quantity: Number(v.qty.toFixed(6)),
          costBasis: Number(v.cost.toFixed(2)),
        };
      }),
    }));

    return { consolidated: holdings, byBroker };
  }
}

export const brokerAccountService = new BrokerAccountService();