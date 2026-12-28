import type { NormalizedMarketObservation } from '../normalization/market-normalizer.js';

export type ValidationIssue = {
  code: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  message: string;
};

export function validateMarketObservation(
  obs: NormalizedMarketObservation,
): { status: 'passed' | 'warning' | 'failed'; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];

  if (obs.high < obs.low) {
    issues.push({
      code: 'OHLC_RANGE_INVALID',
      severity: 'critical',
      message: 'High is less than low',
    });
  }
  if (obs.open < obs.low || obs.open > obs.high) {
    issues.push({ code: 'OPEN_OUT_OF_RANGE', severity: 'high', message: 'Open outside high/low' });
  }
  if (obs.close < obs.low || obs.close > obs.high) {
    issues.push({ code: 'CLOSE_OUT_OF_RANGE', severity: 'high', message: 'Close outside high/low' });
  }
  if (obs.volume !== null && obs.volume < 0) {
    issues.push({ code: 'NEGATIVE_VOLUME', severity: 'critical', message: 'Volume cannot be negative' });
  }

  if (issues.some((i) => i.severity === 'critical' || i.severity === 'high')) {
    return { status: 'failed', issues };
  }
  if (issues.length > 0) {
    return { status: 'warning', issues };
  }
  return { status: 'passed', issues };
}