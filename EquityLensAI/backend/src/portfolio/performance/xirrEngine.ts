export type XirrCashFlow = {
  date: Date;
  amount: number;
};

export type XirrResult = {
  status: 'ok' | 'insufficient_flows' | 'non_converged' | 'invalid_flows';
  xirrPercent: number | null;
  iterationCount: number;
  cashFlowCount: number;
  firstFlowDate: string | null;
  lastFlowDate: string | null;
  message?: string;
};

const MS_PER_DAY = 86_400_000;
const MAX_ITERATIONS = 100;
const TOLERANCE = 1e-7;

function daysBetween(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / MS_PER_DAY;
}

function npv(rate: number, flows: XirrCashFlow[], baseDate: Date): number {
  return flows.reduce((sum, f) => {
    const t = daysBetween(baseDate, f.date) / 365;
    return sum + f.amount / (1 + rate) ** t;
  }, 0);
}

function npvDerivative(rate: number, flows: XirrCashFlow[], baseDate: Date): number {
  return flows.reduce((sum, f) => {
    const t = daysBetween(baseDate, f.date) / 365;
    if (t === 0) return sum;
    return sum - (t * f.amount) / (1 + rate) ** (t + 1);
  }, 0);
}

/**
 * Computes money-weighted XIRR from dated cash flows (investor perspective).
 * Negative amounts = outflows (investments), positive = inflows (withdrawals, terminal value).
 */
export function computeXirr(flows: XirrCashFlow[], terminalValue?: number | null): XirrResult {
  const sorted = [...flows]
    .filter((f) => Number.isFinite(f.amount) && f.amount !== 0)
  if (terminalValue !== undefined && terminalValue !== null && Number.isFinite(terminalValue) && terminalValue !== 0) {
    const lastDate = sorted.length > 0 ? sorted[sorted.length - 1]!.date : new Date();
    sorted.push({ date: lastDate, amount: terminalValue });
  }

  sorted.sort((a, b) => a.date.getTime() - b.date.getTime());

  if (sorted.length < 2) {
    return {
      status: 'insufficient_flows',
      xirrPercent: null,
      iterationCount: 0,
      cashFlowCount: sorted.length,
      firstFlowDate: sorted[0] ? sorted[0].date.toISOString().split('T')[0]! : null,
      lastFlowDate: sorted[0] ? sorted[0].date.toISOString().split('T')[0]! : null,
      message: 'At least two non-zero cash flows are required for XIRR.',
    };
  }

  const hasPositive = sorted.some((f) => f.amount > 0);
  const hasNegative = sorted.some((f) => f.amount < 0);
  if (!hasPositive || !hasNegative) {
    return {
      status: 'invalid_flows',
      xirrPercent: null,
      iterationCount: 0,
      cashFlowCount: sorted.length,
      firstFlowDate: sorted[0]!.date.toISOString().split('T')[0]!,
      lastFlowDate: sorted[sorted.length - 1]!.date.toISOString().split('T')[0]!,
      message: 'XIRR requires both positive and negative cash flows.',
    };
  }

  const baseDate = sorted[0]!.date;
  let rate = 0.1;

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const value = npv(rate, sorted, baseDate);
    const deriv = npvDerivative(rate, sorted, baseDate);
    if (Math.abs(deriv) < 1e-12) break;
    const next = rate - value / deriv;
    if (!Number.isFinite(next) || next <= -0.999999) break;
    if (Math.abs(next - rate) < TOLERANCE) {
      const pct = Number((next * 100).toFixed(4));
      return {
        status: 'ok',
        xirrPercent: pct,
        iterationCount: i + 1,
        cashFlowCount: sorted.length,
        firstFlowDate: sorted[0]!.date.toISOString().split('T')[0]!,
        lastFlowDate: sorted[sorted.length - 1]!.date.toISOString().split('T')[0]!,
      };
    }
    rate = next;
  }

  return {
    status: 'non_converged',
    xirrPercent: null,
    iterationCount: MAX_ITERATIONS,
    cashFlowCount: sorted.length,
    firstFlowDate: sorted[0]!.date.toISOString().split('T')[0]!,
    lastFlowDate: sorted[sorted.length - 1]!.date.toISOString().split('T')[0]!,
    message: 'XIRR did not converge; result withheld.',
  };
}