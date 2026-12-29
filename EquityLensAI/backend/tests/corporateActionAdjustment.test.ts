import { describe, expect, it, vi } from 'vitest';
import { corporateActionAdjustmentService } from '../src/modules/financial-data/services/corporateActionAdjustmentService.js';
import { historicalPriceAdjustmentService } from '../src/modules/financial-data/services/historicalPriceAdjustmentService.js';
import { corporateActionService } from '../src/modules/financial-data/services/corporateActionService.js';

describe('corporateActionAdjustmentService', () => {
  it('computes split factor 1:2', () => {
    expect(corporateActionAdjustmentService.splitFactor(1, 2)).toBeCloseTo(0.5);
  });

  it('applies split backward on prior candles', async () => {
    vi.spyOn(corporateActionService, 'listForInstrument').mockResolvedValue([
      {
        id: 'a1',
        actionType: 'stock_split',
        announcementDate: '2024-06-01',
        exDate: '2024-06-10',
        recordDate: null,
        effectiveDate: null,
        ratioNumerator: 1,
        ratioDenominator: 2,
        amountPerShare: null,
        currency: 'INR',
      },
    ]);

    const result = await historicalPriceAdjustmentService.applyCorporateActions('instrument-1', [
      { date: '2024-06-01', open: 100, high: 110, low: 90, close: 105 },
      { date: '2024-06-15', open: 50, high: 55, low: 45, close: 52 },
    ]);

    expect(result.candles[0]!.close).toBeCloseTo(52.5);
    expect(result.candles[1]!.close).toBeCloseTo(52);
    expect(result.adjustmentFactors).toHaveLength(1);

    vi.restoreAllMocks();
  });
});