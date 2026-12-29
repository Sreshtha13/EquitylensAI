import { AppError } from '../utils/appError.js';
import { VALUATION_ENGINE_VERSION } from './engineVersion.js';
import type { DcfAssumptions, ValuationCalculationResult } from '@equitylensai/shared';

function finite(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function round(value: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function calculateFcffDcf(input: {
  baseRevenue: number | null;
  assumptions: DcfAssumptions;
  netDebt: number | null;
  sharesOutstanding: number | null;
  currency: string | null;
}): ValuationCalculationResult {
  const limitations: string[] = [];
  const { assumptions } = input;

  if (!(assumptions.wacc > assumptions.terminalGrowth)) {
    throw new AppError(
      'VALIDATION_ERROR',
      'WACC must be greater than terminal growth.',
      400,
    );
  }
  if (assumptions.forecastYears < 1 || assumptions.forecastYears > 15) {
    throw new AppError('VALIDATION_ERROR', 'Forecast years must be between 1 and 15.', 400);
  }
  if (!finite(input.baseRevenue) || input.baseRevenue <= 0) {
    limitations.push('Base revenue is unavailable, so FCFF cannot be forecast.');
  }

  const daPct = assumptions.daPercentOfRevenue;
  const capexPct = assumptions.capexPercentOfRevenue;
  const nwcPct = assumptions.nwcPercentOfRevenue;
  if (daPct === null) limitations.push('Depreciation and amortisation percent is unavailable.');
  if (capexPct === null) limitations.push('Capex percent is unavailable.');
  if (nwcPct === null) limitations.push('Working-capital percent is unavailable.');

  if (
    limitations.length > 0 ||
    !finite(input.baseRevenue) ||
    daPct === null ||
    capexPct === null ||
    nwcPct === null
  ) {
    return {
      method: 'dcf',
      engineVersion: VALUATION_ENGINE_VERSION,
      available: false,
      currency: input.currency,
      enterpriseValue: null,
      equityValue: null,
      perShareValue: null,
      details: { assumptions },
      limitations,
    };
  }

  const forecasts: Array<Record<string, number>> = [];
  let revenue = input.baseRevenue;
  let previousNwc = revenue * nwcPct;
  let pvFcff = 0;

  for (let year = 1; year <= assumptions.forecastYears; year += 1) {
    revenue *= 1 + assumptions.revenueGrowth;
    const ebit = revenue * assumptions.ebitMargin;
    const nopat = ebit * (1 - assumptions.taxRate);
    const da = revenue * daPct;
    const capex = revenue * capexPct;
    const nwc = revenue * nwcPct;
    const deltaNwc = nwc - previousNwc;
    previousNwc = nwc;
    const fcff = nopat + da - capex - deltaNwc;
    const discount = (1 + assumptions.wacc) ** year;
    const presentValue = fcff / discount;
    pvFcff += presentValue;
    forecasts.push({
      year,
      revenue: round(revenue),
      ebit: round(ebit),
      nopat: round(nopat),
      da: round(da),
      capex: round(capex),
      deltaNwc: round(deltaNwc),
      fcff: round(fcff),
      presentValue: round(presentValue),
    });
  }

  const last = forecasts[forecasts.length - 1]!;
  const lastFcff = last.fcff ?? 0;
  const terminalFcff = lastFcff * (1 + assumptions.terminalGrowth);
  const terminalValue = terminalFcff / (assumptions.wacc - assumptions.terminalGrowth);
  const pvTerminal = terminalValue / (1 + assumptions.wacc) ** assumptions.forecastYears;
  const enterpriseValue = pvFcff + pvTerminal;

  let equityValue: number | null = null;
  if (input.netDebt === null) {
    limitations.push('Net debt cannot be computed because debt or cash is missing.');
  } else {
    equityValue = enterpriseValue - input.netDebt;
  }

  let perShareValue: number | null = null;
  if (equityValue === null) {
    limitations.push('Equity value is unavailable.');
  } else if (!finite(input.sharesOutstanding) || input.sharesOutstanding <= 0) {
    limitations.push('Shares outstanding are unavailable.');
  } else {
    perShareValue = equityValue / input.sharesOutstanding;
  }

  return {
    method: 'dcf',
    engineVersion: VALUATION_ENGINE_VERSION,
    available: equityValue !== null,
    currency: input.currency,
    enterpriseValue: round(enterpriseValue),
    equityValue: equityValue === null ? null : round(equityValue),
    perShareValue: perShareValue === null ? null : round(perShareValue),
    details: {
      assumptions,
      forecasts,
      pvFcff: round(pvFcff),
      terminalValue: round(terminalValue),
      pvTerminal: round(pvTerminal),
      netDebt: input.netDebt,
    },
    limitations,
  };
}

export function calculatePeValuation(input: {
  eps: number | null;
  targetPe: number | null;
  epsBasis: 'reported' | 'trailing' | 'user_forecast';
  currency: string | null;
  mixedCurrency: boolean;
}): ValuationCalculationResult {
  const limitations = [
    'Forward consensus EPS is unavailable.',
    `EPS basis: ${input.epsBasis}.`,
  ];
  if (input.mixedCurrency) {
    limitations.push(
      'Listing currency and statement currency differ, so a price-based P/E output is not computed.',
    );
    return emptyResult('pe', input.currency, limitations);
  }
  if (!finite(input.eps) || !finite(input.targetPe)) {
    limitations.push('EPS or target P/E is unavailable.');
    return emptyResult('pe', input.currency, limitations);
  }
  const perShareValue = input.eps * input.targetPe;
  return {
    method: 'pe',
    engineVersion: VALUATION_ENGINE_VERSION,
    available: true,
    currency: input.currency,
    enterpriseValue: null,
    equityValue: null,
    perShareValue: round(perShareValue),
    details: { eps: input.eps, targetPe: input.targetPe, epsBasis: input.epsBasis },
    limitations,
  };
}

export function calculatePbValuation(input: {
  bookValuePerShare: number | null;
  targetPb: number | null;
  currency: string | null;
  mixedCurrency: boolean;
}): ValuationCalculationResult {
  const limitations: string[] = [];
  if (input.mixedCurrency) {
    limitations.push(
      'Listing currency and statement currency differ, so a price-based P/B output is not computed.',
    );
    return emptyResult('pb', input.currency, limitations);
  }
  if (!finite(input.bookValuePerShare) || input.bookValuePerShare <= 0) {
    limitations.push('Book value per share is missing, zero, or negative, so P/B is not meaningful.');
    return emptyResult('pb', input.currency, limitations);
  }
  if (!finite(input.targetPb)) {
    limitations.push('Target P/B is unavailable.');
    return emptyResult('pb', input.currency, limitations);
  }
  return {
    method: 'pb',
    engineVersion: VALUATION_ENGINE_VERSION,
    available: true,
    currency: input.currency,
    enterpriseValue: null,
    equityValue: null,
    perShareValue: round(input.bookValuePerShare * input.targetPb),
    details: { bookValuePerShare: input.bookValuePerShare, targetPb: input.targetPb },
    limitations,
  };
}

export function calculateEvEbitdaValuation(input: {
  ebitda: number | null;
  targetMultiple: number | null;
  netDebt: number | null;
  sharesOutstanding: number | null;
  currency: string | null;
}): ValuationCalculationResult {
  const limitations: string[] = [];
  if (!finite(input.ebitda) || !finite(input.targetMultiple)) {
    limitations.push('EBITDA or target EV/EBITDA is unavailable.');
    return emptyResult('ev_ebitda', input.currency, limitations);
  }
  const enterpriseValue = input.ebitda * input.targetMultiple;
  if (input.netDebt === null) {
    limitations.push('Net debt cannot be computed because debt or cash is missing.');
    return {
      method: 'ev_ebitda',
      engineVersion: VALUATION_ENGINE_VERSION,
      available: false,
      currency: input.currency,
      enterpriseValue: round(enterpriseValue),
      equityValue: null,
      perShareValue: null,
      details: { ebitda: input.ebitda, targetMultiple: input.targetMultiple },
      limitations,
    };
  }
  const equityValue = enterpriseValue - input.netDebt;
  let perShareValue: number | null = null;
  if (!finite(input.sharesOutstanding) || input.sharesOutstanding <= 0) {
    limitations.push('Shares outstanding are unavailable.');
  } else {
    perShareValue = equityValue / input.sharesOutstanding;
  }
  return {
    method: 'ev_ebitda',
    engineVersion: VALUATION_ENGINE_VERSION,
    available: perShareValue !== null,
    currency: input.currency,
    enterpriseValue: round(enterpriseValue),
    equityValue: round(equityValue),
    perShareValue: perShareValue === null ? null : round(perShareValue),
    details: {
      ebitda: input.ebitda,
      targetMultiple: input.targetMultiple,
      netDebt: input.netDebt,
    },
    limitations,
  };
}

export function calculateSensitivity(input: {
  baseRevenue: number | null;
  assumptions: DcfAssumptions;
  netDebt: number | null;
  sharesOutstanding: number | null;
  currency: string | null;
}): Record<string, unknown> {
  const waccValues = [input.assumptions.wacc - 0.01, input.assumptions.wacc, input.assumptions.wacc + 0.01];
  const growthValues = [
    input.assumptions.terminalGrowth - 0.005,
    input.assumptions.terminalGrowth,
    input.assumptions.terminalGrowth + 0.005,
  ];
  const waccVsGrowth = waccValues.map((wacc) =>
    growthValues.map((terminalGrowth) => {
      if (!(wacc > terminalGrowth)) return null;
      try {
        return calculateFcffDcf({
          ...input,
          assumptions: { ...input.assumptions, wacc, terminalGrowth },
        }).perShareValue;
      } catch {
        return null;
      }
    }),
  );

  const revenueGrowthValues = [
    input.assumptions.revenueGrowth - 0.02,
    input.assumptions.revenueGrowth,
    input.assumptions.revenueGrowth + 0.02,
  ];
  const marginValues = [
    input.assumptions.ebitMargin - 0.02,
    input.assumptions.ebitMargin,
    input.assumptions.ebitMargin + 0.02,
  ];
  const growthVsMargin = revenueGrowthValues.map((revenueGrowth) =>
    marginValues.map((ebitMargin) => {
      try {
        return calculateFcffDcf({
          ...input,
          assumptions: { ...input.assumptions, revenueGrowth, ebitMargin },
        }).perShareValue;
      } catch {
        return null;
      }
    }),
  );

  return {
    waccVsTerminalGrowth: { waccValues, growthValues, values: waccVsGrowth },
    revenueGrowthVsEbitMargin: { revenueGrowthValues, marginValues, values: growthVsMargin },
    discountRateVsTerminalValue: { waccValues, growthValues, values: waccVsGrowth },
  };
}

function emptyResult(
  method: ValuationCalculationResult['method'],
  currency: string | null,
  limitations: string[],
): ValuationCalculationResult {
  return {
    method,
    engineVersion: VALUATION_ENGINE_VERSION,
    available: false,
    currency,
    enterpriseValue: null,
    equityValue: null,
    perShareValue: null,
    details: {},
    limitations,
  };
}
