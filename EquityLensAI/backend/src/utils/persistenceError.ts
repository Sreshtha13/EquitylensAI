import { AppError } from './appError.js';

export function throwPersistenceFailed(operation: string): never {
  throw new AppError(
    'PERSISTENCE_FAILED',
    `The database did not confirm the ${operation} operation`,
    502,
  );
}
