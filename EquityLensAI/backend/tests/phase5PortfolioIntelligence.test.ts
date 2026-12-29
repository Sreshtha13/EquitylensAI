import { describe, expect, it } from 'vitest';
import { computeXirr } from '../src/portfolio/performance/xirrEngine.js';
import { computeTwr } from '../src/portfolio/performance/twrEngine.js';
import { buildXirrCashFlowsFromTransactions } from '../src/portfolio/performance/portfolioCashFlows.js';
import type { PortfolioTransaction } from '@equitylensai/shared';
import { indianCapitalGainsService } from '../src/portfolio/services/indianCapitalGainsService.js';

const baseTx = (partial: Partial<PortfolioTransaction>): PortfolioTransaction => ({
  id: partial.id ?? 'tx-1',
  portfolioId: 'p1',
  type: partial.type ?? 'BUY',
  symbol: partial.symbol ?? 'RELIANCE',
  exchange: partial.exchange ?? 'NSE',
  quantity: partial.quantity ?? 10,
  price: partial.price ?? 100,
  currency: 'INR',
  fees: partial.fees ?? 0,
  taxes: partial.taxes ?? 0,
  totalAmount: partial.totalAmount ?? 1000,
  tradeDate: partial.tradeDate ?? '2024-01-15T00:00:00.000Z',
  createdAt: partial.createdAt ?? '2024-01-15T00:00:00.000Z',
  updatedAt: partial.updatedAt ?? '2024-01-15T00:00:00.000Z',
  ...partial,
});

describe('Phase 5 XIRR engine', () => {
  it('computes XIRR for simple buy and positive terminal value', () => {
    const flows = [
      { date: new Date('2024-01-01'), amount: -10_000 },
      { date: new Date('2025-01-01'), amount: 11_000 },
    ];
    const result = computeXirr(flows);
    expect(result.status).toBe('ok');
    expect(result.xirrPercent).not.toBeNull();
    expect(result.xirrPercent!).toBeGreaterThan(5);
    expect(result.xirrPercent!).toBeLessThan(15);
  });

  it('withholds XIRR when flows are single-signed', () => {
    const result = computeXirr([{ date: new Date(), amount: -100 }]);
    expect(result.status).toBe('insufficient_flows');
    expect(result.xirrPercent).toBeNull();
  });

  it('builds ledger cash flows from transactions', () => {
    const txs = [
      baseTx({ type: 'DEPOSIT', price: 5000, quantity: 1, totalAmount: 5000 }),
      baseTx({ id: 't2', type: 'BUY', quantity: 10, price: 100, totalAmount: 1000 }),
    ];
    const flows = buildXirrCashFlowsFromTransactions(txs);
    expect(flows.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Phase 5 TWR engine', () => {
  it('links sub-period returns excluding external cash flow', () => {
    const twr = computeTwr([
      { date: '2024-01-01', totalValue: 100, externalCashFlow: 0 },
      { date: '2024-01-02', totalValue: 110, externalCashFlow: 0 },
      { date: '2024-01-03', totalValue: 120, externalCashFlow: 50 },
    ]);
    expect(twr.status).toBe('ok');
    expect(twr.twrPercent).not.toBeNull();
    expect(twr.linkedPeriodCount).toBe(2);
  });
});

describe('Phase 5 Indian capital gains FIFO', () => {
  it('classifies STCG vs LTCG by holding period', async () => {
    const txs = [
      baseTx({
        id: 'b1',
        type: 'BUY',
        tradeDate: '2023-01-10T00:00:00.000Z',
        quantity: 5,
        price: 100,
        totalAmount: 500,
      }),
      baseTx({
        id: 's1',
        type: 'SELL',
        tradeDate: '2023-06-10T00:00:00.000Z',
        quantity: 5,
        price: 120,
        totalAmount: 600,
      }),
    ];
    const report = await indianCapitalGainsService.computeReport(txs, '2023-24');
    expect(report.lines.length).toBe(1);
    expect(report.lines[0]!.classification).toBe('STCG');
    expect(report.status).toMatch(/complete|preliminary/);
  });
});