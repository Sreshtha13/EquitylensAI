import type { PortfolioTransaction } from '@equitylensai/shared';
import type { XirrCashFlow } from './xirrEngine.js';

/**
 * Builds investor-perspective cash flows for XIRR from the transaction ledger.
 * Outflows (negative): buys, fees, deposits treated as new capital.
 * Inflows (positive): sells net, dividends, withdrawals.
 */
export function buildXirrCashFlowsFromTransactions(
  transactions: PortfolioTransaction[],
): XirrCashFlow[] {
  const sorted = [...transactions].sort(
    (a, b) => new Date(a.tradeDate).getTime() - new Date(b.tradeDate).getTime(),
  );

  const flows: XirrCashFlow[] = [];

  for (const tx of sorted) {
    const date = new Date(tx.tradeDate);
    let amount = 0;

    switch (tx.type) {
      case 'DEPOSIT':
        amount = -(tx.totalAmount || tx.price * tx.quantity || 0);
        break;
      case 'WITHDRAWAL':
        amount = tx.totalAmount || tx.price * tx.quantity || 0;
        break;
      case 'BUY':
        amount = -(tx.quantity * tx.price + (tx.fees || 0) + (tx.taxes || 0));
        break;
      case 'SELL':
        amount = tx.quantity * tx.price - (tx.fees || 0) - (tx.taxes || 0);
        break;
      case 'DIVIDEND':
        amount = tx.totalAmount || tx.quantity * tx.price || 0;
        break;
      case 'FEE':
        amount = -(tx.fees || tx.totalAmount || 0);
        break;
      default:
        break;
    }

    if (amount !== 0 && Number.isFinite(amount)) {
      flows.push({ date, amount });
    }
  }

  return flows;
}

export function externalCashFlowForDate(
  transactions: PortfolioTransaction[],
  dateStr: string,
): number {
  let ext = 0;
  for (const tx of transactions) {
    if (tx.tradeDate.split('T')[0] !== dateStr) continue;
    if (tx.type === 'DEPOSIT') {
      ext += tx.totalAmount || tx.price * tx.quantity || 0;
    } else if (tx.type === 'WITHDRAWAL') {
      ext -= tx.totalAmount || tx.price * tx.quantity || 0;
    }
  }
  return ext;
}