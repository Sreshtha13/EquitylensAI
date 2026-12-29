export type TwrValuationPoint = {
  date: string;
  totalValue: number;
  externalCashFlow: number;
};

export type TwrResult = {
  status: 'ok' | 'insufficient_data' | 'partial';
  twrPercent: number | null;
  linkedPeriodCount: number;
  subPeriodReturns: Array<{ fromDate: string; toDate: string; returnPercent: number }>;
  coveragePercent: number;
  calculationNotes: string[];
};

/**
 * Time-weighted return: geometric linking of sub-period returns.
 * externalCashFlow on a date is excluded from performance (deposits/withdrawals only).
 */
export function computeTwr(points: TwrValuationPoint[]): TwrResult {
  const notes: string[] = [];
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));

  if (sorted.length < 2) {
    return {
      status: 'insufficient_data',
      twrPercent: null,
      linkedPeriodCount: 0,
      subPeriodReturns: [],
      coveragePercent: 0,
      calculationNotes: ['At least two valuation points are required for TWR.'],
    };
  }

  const subPeriodReturns: TwrResult['subPeriodReturns'] = [];
  let cumulativeFactor = 1;
  let skipped = 0;

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const cur = sorted[i]!;
    const v0 = prev.totalValue;
    const v1 = cur.totalValue;
    const ext = cur.externalCashFlow;

    if (v0 <= 0) {
      skipped++;
      continue;
    }

    const periodReturn = (v1 - ext) / v0 - 1;
    if (!Number.isFinite(periodReturn)) {
      skipped++;
      continue;
    }

    subPeriodReturns.push({
      fromDate: prev.date,
      toDate: cur.date,
      returnPercent: Number((periodReturn * 100).toFixed(4)),
    });
    cumulativeFactor *= 1 + periodReturn;
  }

  const coveragePercent =
    sorted.length > 1
      ? Number((((sorted.length - 1 - skipped) / (sorted.length - 1)) * 100).toFixed(1))
      : 0;

  if (subPeriodReturns.length === 0) {
    return {
      status: 'insufficient_data',
      twrPercent: null,
      linkedPeriodCount: 0,
      subPeriodReturns: [],
      coveragePercent,
      calculationNotes: ['No valid sub-periods for TWR linking.'],
    };
  }

  if (skipped > 0) {
    notes.push(`${skipped} sub-period(s) skipped due to zero or invalid starting value.`);
  }

  const twrPercent = Number(((cumulativeFactor - 1) * 100).toFixed(4));

  return {
    status: skipped > 0 ? 'partial' : 'ok',
    twrPercent,
    linkedPeriodCount: subPeriodReturns.length,
    subPeriodReturns,
    coveragePercent,
    calculationNotes: notes,
  };
}