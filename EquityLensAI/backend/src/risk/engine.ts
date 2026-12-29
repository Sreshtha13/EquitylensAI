import type { RedFlag } from '@equitylensai/shared';
import { RedFlagRuleRegistry, type RedFlagEvaluationInput } from './rules.js';

export type { RedFlagEvaluationInput };

export class RedFlagEngine {
  constructor(private readonly registry = new RedFlagRuleRegistry()) {}

  evaluate(input: RedFlagEvaluationInput, exchange = 'NSE'): RedFlag[] {
    return this.registry.list().flatMap((rule) => rule.evaluate(input, exchange));
  }
}

export const redFlagEngine = new RedFlagEngine();

export function evaluateRedFlags(
  input: RedFlagEvaluationInput,
  exchange = 'NSE',
): RedFlag[] {
  return redFlagEngine.evaluate(input, exchange);
}
