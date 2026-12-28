import { AppError } from '../../../utils/appError.js';

/**
 * No licensed shareholding provider is integrated. Returns explicit unavailable state.
 */
export class ShareholdingService {
  async getShareholding(_instrumentId: string): Promise<never> {
    throw new AppError(
      'PROVIDER_UNAVAILABLE',
      'Shareholding data is not available from configured providers',
      503,
      { retryable: false },
    );
  }
}

export const shareholdingService = new ShareholdingService();