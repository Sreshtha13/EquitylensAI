import { dataQualityService } from './data-quality.service.js';

export type ProviderObservationPair = {
  providerCodeA: string;
  providerCodeB: string;
  field: string;
  valueA: number;
  valueB: number;
  tolerancePct: number;
};

export class ProviderReconciliationService {
  async reconcileQuotePrices(pair: ProviderObservationPair): Promise<'VERIFIED' | 'CONFLICTED'> {
    const denom = Math.max(Math.abs(pair.valueA), Math.abs(pair.valueB), 1e-9);
    const diffPct = (Math.abs(pair.valueA - pair.valueB) / denom) * 100;
    const status = diffPct <= pair.tolerancePct ? 'VERIFIED' : 'CONFLICTED';

    await dataQualityService.recordCheck({
      validationType: 'provider_reconciliation',
      validationStatus: status === 'VERIFIED' ? 'passed' : 'warning',
      severity: status === 'VERIFIED' ? 'info' : 'medium',
      validationResult: {
        field: pair.field,
        providerCodeA: pair.providerCodeA,
        providerCodeB: pair.providerCodeB,
        valueA: pair.valueA,
        valueB: pair.valueB,
        diffPct,
        tolerancePct: pair.tolerancePct,
        status,
      },
    });

    return status;
  }
}

export const providerReconciliationService = new ProviderReconciliationService();