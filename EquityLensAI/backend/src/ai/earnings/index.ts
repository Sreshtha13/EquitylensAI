import { AppError } from '../../utils/appError.js';
import { quarterlyProduct } from '../analysis/quarterlyAnalysis.js';

export async function analyzeEarnings(symbol?: string, exchange?: string) {
  if (!symbol) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Symbol is required for quarterly earnings analysis.',
      400,
    );
  }
  return quarterlyProduct(symbol, exchange);
}
