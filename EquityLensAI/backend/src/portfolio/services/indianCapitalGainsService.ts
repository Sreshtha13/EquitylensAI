import type { PortfolioTransaction } from '@equitylensai/shared';
import { phase5PortfolioRepository } from '../repositories/phase5PortfolioRepository.js';

export type TaxLot = {
  lotId: string;
  symbol: string;
  exchange: string;
  acquisitionDate: string;
  quantityRemaining: number;
  costBasisPerUnit: number;
  totalCostBasis: number;
  instrumentKind: string;
};

export type CapitalGainsLine = {
  symbol: string;
  exchange: string;
  saleDate: string;
  quantity: number;
  saleProceeds: number;
  costBasis: number;
  gain: number;
  holdingDays: number;
  classification: 'STCG' | 'LTCG' | 'UNKNOWN';
  taxRuleVersion: string | null;
  status: 'complete' | 'preliminary';
  issues: string[];
};

export type CapitalGainsReport = {
  financialYear: string;
  status: 'preliminary' | 'complete' | 'incomplete';
  ruleVersionCode: string | null;
  totalStcg: number;
  totalLtcg: number;
  lines: CapitalGainsLine[];
  validationIssues: string[];
  disclaimer: string;
};

function fyForDate(isoDate: string): string {
  const d = new Date(isoDate);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  if (m >= 4) return `${y}-${(y + 1).toString().slice(-2)}`;
  return `${y - 1}-${y.toString().slice(-2)}`;
}

function buildFifoLots(transactions: PortfolioTransaction[]): TaxLot[] {
  const sorted = [...transactions].sort(
    (a, b) => new Date(a.tradeDate).getTime() - new Date(b.tradeDate).getTime(),
  );
  const lots: TaxLot[] = [];

  for (const tx of sorted) {
    if (tx.type !== 'BUY' || !tx.symbol) continue;
    const unitCost =
      tx.quantity > 0
        ? (tx.quantity * tx.price + (tx.fees || 0) + (tx.taxes || 0)) / tx.quantity
        : 0;
    lots.push({
      lotId: tx.id,
      symbol: tx.symbol,
      exchange: tx.exchange || 'NSE',
      acquisitionDate: tx.tradeDate.split('T')[0]!,
      quantityRemaining: tx.quantity,
      costBasisPerUnit: unitCost,
      totalCostBasis: tx.quantity * unitCost,
      instrumentKind: tx.instrumentKind || 'equity',
    });
  }
  return lots;
}

function consumeFifo(
  lots: TaxLot[],
  symbol: string,
  exchange: string,
  quantity: number,
): { costBasis: number; issues: string[] } {
  let remaining = quantity;
  let cost = 0;
  const issues: string[] = [];
  const symLots = lots.filter((l) => l.symbol === symbol && l.exchange === exchange && l.quantityRemaining > 0);

  for (const lot of symLots) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, lot.quantityRemaining);
    cost += take * lot.costBasisPerUnit;
    lot.quantityRemaining -= take;
    remaining -= take;
  }

  if (remaining > 0.0001) {
    issues.push(`Insufficient tax lots to match sale of ${quantity} ${symbol}`);
  }

  return { costBasis: cost, issues };
}

export class IndianCapitalGainsService {
  async computeReport(
    transactions: PortfolioTransaction[],
    financialYear?: string,
  ): Promise<CapitalGainsReport> {
    const lots = buildFifoLots(transactions);
    const rule = await phase5PortfolioRepository.getActiveTaxRule(new Date().toISOString().split('T')[0]!);
    const stcgDays =
      (rule?.rules as { equityListed?: { stcgDays?: number } })?.equityListed?.stcgDays ?? 365;

    const lines: CapitalGainsLine[] = [];
    const validationIssues: string[] = [];

    const sells = transactions
      .filter((t) => t.type === 'SELL' && t.symbol)
      .sort((a, b) => new Date(a.tradeDate).getTime() - new Date(b.tradeDate).getTime());

    for (const sell of sells) {
      const saleDate = sell.tradeDate.split('T')[0]!;
      const fy = fyForDate(saleDate);
      if (financialYear && fy !== financialYear) continue;

      const proceeds = sell.quantity * sell.price - (sell.fees || 0) - (sell.taxes || 0);
      const { costBasis, issues } = consumeFifo(lots, sell.symbol!, sell.exchange || 'NSE', sell.quantity);
      validationIssues.push(...issues);

      const buyLots = lots.filter((l) => l.symbol === sell.symbol);
      const acquisitionDate = buyLots[0]?.acquisitionDate;
      let holdingDays = 0;
      let classification: CapitalGainsLine['classification'] = 'UNKNOWN';
      const lineIssues: string[] = [...issues];

      if (!acquisitionDate) {
        lineIssues.push('Missing acquisition date for FIFO match');
      } else {
        holdingDays = Math.floor(
          (new Date(saleDate).getTime() - new Date(acquisitionDate).getTime()) / 86_400_000,
        );
        classification = holdingDays > stcgDays ? 'LTCG' : 'STCG';
      }

      if (sell.price <= 0) lineIssues.push('Missing or zero sale price');

      lines.push({
        symbol: sell.symbol!,
        exchange: sell.exchange || 'NSE',
        saleDate,
        quantity: sell.quantity,
        saleProceeds: Number(proceeds.toFixed(2)),
        costBasis: Number(costBasis.toFixed(2)),
        gain: Number((proceeds - costBasis).toFixed(2)),
        holdingDays,
        classification,
        taxRuleVersion: rule?.versionCode ?? null,
        status: lineIssues.length > 0 ? 'preliminary' : 'complete',
        issues: lineIssues,
      });
    }

    const totalStcg = lines
      .filter((l) => l.classification === 'STCG')
      .reduce((s, l) => s + l.gain, 0);
    const totalLtcg = lines
      .filter((l) => l.classification === 'LTCG')
      .reduce((s, l) => s + l.gain, 0);

    const status =
      validationIssues.length > 0 || lines.some((l) => l.status === 'preliminary')
        ? 'preliminary'
        : lines.length === 0
          ? 'incomplete'
          : 'complete';

    return {
      financialYear: financialYear ?? fyForDate(new Date().toISOString()),
      status,
      ruleVersionCode: rule?.versionCode ?? null,
      totalStcg: Number(totalStcg.toFixed(2)),
      totalLtcg: Number(totalLtcg.toFixed(2)),
      lines,
      validationIssues,
      disclaimer:
        'Estimates only. FIFO tax lots use transaction ledger data; verify classifications and rates with a qualified tax adviser before filing.',
    };
  }

  getTaxLots(transactions: PortfolioTransaction[]): TaxLot[] {
    return buildFifoLots(transactions).map((l) => ({ ...l }));
  }
}

export const indianCapitalGainsService = new IndianCapitalGainsService();