import { logger } from '../../../utils/logger.js';
import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';

export type PipelineStep = {
  name: string;
  run: () => Promise<void>;
};

/**
 * Standard 12-step ingestion sequence (logical grouping in code).
 */
export async function runIngestionPipeline(
  job: IngestionJobRecord,
  steps: {
    validateRequest: () => Promise<void>;
    resolveProvider: () => Promise<{ providerCode: string; providerId: string }>;
    validateCapability: () => Promise<void>;
    fetchProviderData: () => Promise<unknown>;
    validateResponseStructure: (raw: unknown) => Promise<void>;
    normalize: (raw: unknown) => Promise<unknown>;
    resolveInstrument: () => Promise<{ instrumentId: string }>;
    runQualityChecks: (normalized: unknown) => Promise<{ accepted: number; rejected: number; warnings: number }>;
    persist: (normalized: unknown) => Promise<number>;
    persistProvenance: (raw: unknown, normalized: unknown) => Promise<void>;
    updateFreshness?: () => Promise<void>;
  },
): Promise<IngestionRunResult> {
  const stepLog: string[] = [];

  await steps.validateRequest();
  stepLog.push('validate_request');

  const provider = await steps.resolveProvider();
  stepLog.push('resolve_provider');

  await steps.validateCapability();
  stepLog.push('validate_capability');

  const raw = await steps.fetchProviderData();
  stepLog.push('fetch_provider_data');

  await steps.validateResponseStructure(raw);
  stepLog.push('validate_response');

  const normalized = await steps.normalize(raw);
  stepLog.push('normalize');

  const instrument = await steps.resolveInstrument();
  stepLog.push('resolve_instrument');

  const quality = await steps.runQualityChecks(normalized);
  stepLog.push('quality_checks');

  const persisted = await steps.persist(normalized);
  stepLog.push('persist');

  await steps.persistProvenance(raw, normalized);
  stepLog.push('provenance');

  if (steps.updateFreshness) {
    await steps.updateFreshness();
    stepLog.push('freshness');
  }

  logger.debug({ jobId: job.id, stepLog }, 'Ingestion pipeline completed');

  return {
    jobId: job.id,
    recordsAccepted: persisted || quality.accepted,
    recordsRejected: quality.rejected,
    warnings: quality.warnings,
    metadata: { providerCode: provider.providerCode, steps: stepLog },
  };
}