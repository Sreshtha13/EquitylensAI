/**
 * Stage 7 scaffold: explicit adjustment factors and reproducible corporate-action math.
 * Structured actions are read from `corporate_actions`; price series adjustment is not applied silently.
 */
import { AppError } from '../../../utils/appError.js';

const CALCULATION_VERSION = '1.0.0';

export type AdjustmentFactor = {
  actionId: string;
  effectiveDate: string;
  factor: number;
  calculationVersion: string;
};

export class CorporateActionAdjustmentService {
  readonly calculationVersion = CALCULATION_VERSION;

  /**
   * Computes multiplicative adjustment factor for a split (e.g. 1:2 → 0.5).
   */
  splitFactor(numerator: number, denominator: number): number {
    if (numerator <= 0 || denominator <= 0) {
      throw new AppError('INVALID_CORPORATE_ACTION', 'Split ratio must be positive', 400);
    }
    return numerator / denominator;
  }

  bonusFactor(bonusNumerator: number, bonusDenominator: number): number {
    if (bonusNumerator < 0 || bonusDenominator <= 0) {
      throw new AppError('INVALID_CORPORATE_ACTION', 'Bonus ratio invalid', 400);
    }
    return bonusDenominator / (bonusNumerator + bonusDenominator);
  }
}

export const corporateActionAdjustmentService = new CorporateActionAdjustmentService();