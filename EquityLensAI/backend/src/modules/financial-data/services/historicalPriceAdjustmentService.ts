import { corporateActionAdjustmentService } from './corporateActionAdjustmentService.js';
import { corporateActionService } from './corporateActionService.js';

export type OhlcBar = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number | undefined;
};

export type AdjustedHistoricalResult = {
  candles: OhlcBar[];
  rawCandles: OhlcBar[];
  calculationVersion: string;
  adjustmentFactors: Array<{
    actionId: string;
    effectiveDate: string;
    factor: number;
    actionType: string;
  }>;
};

function actionEffectiveDate(action: {
  exDate: string | null;
  effectiveDate: string | null;
  announcementDate: string | null;
}): string | null {
  return action.exDate ?? action.effectiveDate ?? action.announcementDate;
}

function priceFactorForAction(action: {
  actionType: string;
  ratioNumerator: number | null;
  ratioDenominator: number | null;
}): number | null {
  const num = action.ratioNumerator;
  const den = action.ratioDenominator;
  if (num === null || den === null) return null;

  if (action.actionType === 'stock_split') {
    return corporateActionAdjustmentService.splitFactor(num, den);
  }
  if (action.actionType === 'bonus') {
    return corporateActionAdjustmentService.bonusFactor(num, den);
  }
  return null;
}

export class HistoricalPriceAdjustmentService {
  async applyCorporateActions(
    instrumentId: string,
    candles: OhlcBar[],
  ): Promise<AdjustedHistoricalResult> {
    const actions = await corporateActionService.listForInstrument(instrumentId);

    const adjustable = actions
      .map((a) => {
        const effectiveDate = actionEffectiveDate(a);
        const factor = priceFactorForAction(a);
        if (!effectiveDate || factor === null) return null;
        return { ...a, effectiveDate, factor };
      })
      .filter((a): a is NonNullable<typeof a> => a !== null)
      .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate));

    const adjusted = candles.map((c) => ({ ...c }));
    const factorsApplied: AdjustedHistoricalResult['adjustmentFactors'] = [];

    for (const action of adjustable) {
      factorsApplied.push({
        actionId: action.id,
        effectiveDate: action.effectiveDate,
        factor: action.factor,
        actionType: action.actionType,
      });

      for (const bar of adjusted) {
        if (bar.date < action.effectiveDate) {
          bar.open *= action.factor;
          bar.high *= action.factor;
          bar.low *= action.factor;
          bar.close *= action.factor;
        }
      }
    }

    return {
      candles: adjusted,
      rawCandles: candles,
      calculationVersion: corporateActionAdjustmentService.calculationVersion,
      adjustmentFactors: factorsApplied,
    };
  }
}

export const historicalPriceAdjustmentService = new HistoricalPriceAdjustmentService();