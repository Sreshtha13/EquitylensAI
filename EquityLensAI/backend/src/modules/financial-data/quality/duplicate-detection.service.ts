import { dataQualityService } from './data-quality.service.js';

export class DuplicateDetectionService {
  async flagDuplicate(input: {
    providerId?: string | null;
    entityType: string;
    entityId: string;
    naturalKey: string;
  }): Promise<void> {
    await dataQualityService.recordCheck({
      providerId: input.providerId ?? null,
      validationType: 'duplicate_detection',
      validationStatus: 'warning',
      severity: 'low',
      validationResult: {
        entityType: input.entityType,
        entityId: input.entityId,
        naturalKey: input.naturalKey,
      },
      relatedEntityType: input.entityType,
      relatedEntityId: input.entityId,
    });
  }
}

export const duplicateDetectionService = new DuplicateDetectionService();