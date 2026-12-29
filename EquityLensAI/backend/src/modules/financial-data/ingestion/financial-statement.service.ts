import { yahooFinancialProvider } from '../../../financial/providers/yahooFinancialProvider.js';
import { AppError } from '../../../utils/appError.js';
import { canonicalInstrumentRepository } from '../repositories/canonicalInstrumentRepository.js';
import { dataProviderRepository } from '../repositories/dataProviderRepository.js';
import { dataProvenanceRepository } from '../repositories/dataProvenanceRepository.js';
import { financialStatementRepository } from '../repositories/financialStatementRepository.js';
import { financialDataProviderRegistry } from '../providers/provider.registry.js';
import { normalizeIncomeStatements } from '../normalization/financial-normalizer.js';
import { runIngestionPipeline } from './ingestion-pipeline.js';
import type { IngestionJobRecord } from '../jobs/job-types.js';
import type { IngestionRunResult } from './ingestion.types.js';

export async function runFinancialStatementIngestion(
  job: IngestionJobRecord,
): Promise<IngestionRunResult> {
  const instrumentId = String(job.payload.instrumentId ?? job.instrumentId ?? '');
  const exchange = job.payload.exchange as string | undefined;

  return runIngestionPipeline(job, {
    validateRequest: async () => {
      if (!instrumentId) {
        throw new AppError('INGESTION_INVALID_PAYLOAD', 'financial-statement job requires instrumentId', 400);
      }
    },
    resolveProvider: async () => {
      const adapter = financialDataProviderRegistry.getForCapability('annual_financial_statements');
      const providers = await dataProviderRepository.listActive();
      const row = providers.find((p) => p.providerCode === adapter.providerCode);
      if (!row) throw new AppError('PROVIDER_UNKNOWN', 'yahoo_finance registry row missing', 503);
      return { providerCode: adapter.providerCode, providerId: row.id };
    },
    validateCapability: async () => {
      const adapter = financialDataProviderRegistry.getForCapability('annual_financial_statements');
      if (!adapter.isConfigured()) {
        throw new AppError('PROVIDER_UNAVAILABLE', 'Yahoo financial provider unavailable', 503);
      }
    },
    fetchProviderData: async () => {
      const instrument = await canonicalInstrumentRepository.getById(instrumentId);
      const listing = canonicalInstrumentRepository.pickListing(instrument, exchange);
      return yahooFinancialProvider.getFinancialData({
        symbol: listing.tradingSymbol,
        exchange: listing.exchange,
      });
    },
    validateResponseStructure: async (raw) => {
      const data = raw as { incomeStatements?: unknown };
      if (!data || !Array.isArray(data.incomeStatements)) {
        throw new AppError('PROVIDER_INVALID_RESPONSE', 'Financial provider returned invalid payload', 502);
      }
    },
    normalize: async (raw) => normalizeIncomeStatements(raw as Parameters<typeof normalizeIncomeStatements>[0]),
    resolveInstrument: async () => ({ instrumentId }),
    runQualityChecks: async (normalized) => {
      const n = normalized as ReturnType<typeof normalizeIncomeStatements>;
      const total = n.annual.length + n.quarterly.length;
      return { accepted: total, rejected: 0, warnings: total === 0 ? 1 : 0 };
    },
    persist: async (normalized) => {
      const n = normalized as ReturnType<typeof normalizeIncomeStatements>;
      const provider = await dataProviderRepository.listActive();
      const yahoo = provider.find((p) => p.providerCode === 'yahoo_finance');
      if (!yahoo) return 0;
      const annual = await financialStatementRepository.upsertIncomeStatementBatch(
        instrumentId,
        yahoo.id,
        n.annual,
        'consolidated',
        'annual',
      );
      const quarterly = await financialStatementRepository.upsertIncomeStatementBatch(
        instrumentId,
        yahoo.id,
        n.quarterly,
        'consolidated',
        'quarterly',
      );
      return annual + quarterly;
    },
    persistProvenance: async (raw) => {
      const data = raw as { symbol: string; retrievedAt: string; source: string };
      const providers = await dataProviderRepository.listActive();
      const yahoo = providers.find((p) => p.providerCode === 'yahoo_finance');
      if (!yahoo) return;
      await dataProvenanceRepository.upsertSourceRecord({
        providerId: yahoo.id,
        sourceIdentifier: `financials:${instrumentId}:${data.retrievedAt}`,
        sourceTimestamp: data.retrievedAt,
        rawPayload: { symbol: data.symbol, source: data.source },
        instrumentId,
        ingestionJobId: job.id,
        relatedEntityType: 'financial_statement',
        relatedEntityId: instrumentId,
      });
    },
  });
}