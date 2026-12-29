import crypto from 'node:crypto';
import type { DcfAssumptions, ValuationMethod } from '@equitylensai/shared';
import { AppError } from '../utils/appError.js';
import { comparisonService } from '../compare/services/comparisonService.js';
import { peerDiscoveryService } from '../compare/services/peerDiscoveryService.js';
import {
  calculateEvEbitdaValuation,
  calculateFcffDcf,
  calculatePbValuation,
  calculatePeValuation,
  calculateSensitivity,
} from './calculators.js';
import { VALUATION_ENGINE_VERSION } from './engineVersion.js';
import { loadValuationInputs } from './inputs.js';
import { valuationRepository } from './repository.js';

function defaultAssumptions(inputs: Awaited<ReturnType<typeof loadValuationInputs>>): DcfAssumptions {
  const taxRate =
    inputs.taxExpense !== null && inputs.incomeBeforeTax !== null && inputs.incomeBeforeTax !== 0
      ? Math.min(Math.max(inputs.taxExpense / inputs.incomeBeforeTax, 0), 0.5)
      : 0.25;
  return {
    forecastYears: 5,
    revenueGrowth: 0.06,
    ebitMargin:
      inputs.ebit !== null && inputs.revenue ? inputs.ebit / inputs.revenue : 0.12,
    taxRate,
    daPercentOfRevenue:
      inputs.depreciationAmortization !== null && inputs.revenue
        ? inputs.depreciationAmortization / inputs.revenue
        : null,
    capexPercentOfRevenue:
      inputs.capex !== null && inputs.revenue ? Math.abs(inputs.capex) / inputs.revenue : null,
    nwcPercentOfRevenue: 0.1,
    wacc: 0.11,
    terminalGrowth: 0.03,
  };
}

export class ValuationStudioService {
  async financialInputs(symbol: string, exchange?: string) {
    return loadValuationInputs(symbol, exchange);
  }

  async list(userId: string) {
    return valuationRepository.listByUser(userId);
  }

  async get(userId: string, modelId: string) {
    const model = await valuationRepository.get(modelId, userId);
    if (!model) throw new AppError('NOT_FOUND', 'Valuation model not found', 404);
    return model;
  }

  async create(userId: string, input: { symbol: string; exchange?: string; name?: string; method?: ValuationMethod }) {
    const inputs = await loadValuationInputs(input.symbol, input.exchange);
    const now = new Date().toISOString();
    const model = {
      id: crypto.randomUUID(),
      userId,
      symbol: inputs.symbol,
      exchange: inputs.exchange,
      name: input.name?.trim() || `${inputs.symbol} valuation`,
      method: input.method ?? 'dcf',
      engineVersion: VALUATION_ENGINE_VERSION,
      createdAt: now,
      updatedAt: now,
      assumptions: defaultAssumptions(inputs) as unknown as Record<string, unknown>,
      scenarios: {
        bull: { source: 'system-suggested', ...defaultAssumptions(inputs), revenueGrowth: 0.09 },
        base: { source: 'system-suggested', ...defaultAssumptions(inputs) },
        bear: { source: 'system-suggested', ...defaultAssumptions(inputs), revenueGrowth: 0.03 },
      },
      snapshot: inputs as unknown as Record<string, unknown>,
      result: null,
    };
    const created = {
      ...model,
      assumptions: { ...model.assumptions, source: 'system-suggested' },
    };
    await valuationRepository.save(created);
    if (created.snapshot) {
      await valuationRepository.persistSnapshot(created, crypto.randomUUID());
    }
    return {
      ...model,
      assumptions: { ...model.assumptions, source: 'system-suggested' },
    };
  }

  async update(
    userId: string,
    modelId: string,
    input: { name?: string; method?: ValuationMethod; assumptions?: Record<string, unknown> },
  ) {
    const model = await this.get(userId, modelId);
    const updated = {
      ...model,
      name: input.name?.trim() || model.name,
      method: input.method ?? model.method,
      assumptions: input.assumptions
        ? { ...model.assumptions, ...input.assumptions, source: 'user-edited' }
        : model.assumptions,
      updatedAt: new Date().toISOString(),
    };
    await valuationRepository.save(updated);
    return updated;
  }

  calculateFromInputs(
    method: ValuationMethod,
    inputs: Awaited<ReturnType<typeof loadValuationInputs>>,
    assumptions: Record<string, unknown>,
  ) {
    if (method === 'dcf') {
      return calculateFcffDcf({
        baseRevenue: inputs.revenue,
        assumptions: assumptions as unknown as DcfAssumptions,
        netDebt: inputs.netDebt,
        sharesOutstanding: inputs.sharesOutstanding,
        currency: inputs.statementCurrency,
      });
    }
    if (method === 'pe') {
      return calculatePeValuation({
        eps: inputs.eps,
        targetPe: typeof assumptions.targetPe === 'number' ? assumptions.targetPe : inputs.trailingPe,
        epsBasis: assumptions.epsBasis === 'user_forecast' ? 'user_forecast' : 'trailing',
        currency: inputs.listingCurrency ?? inputs.statementCurrency,
        mixedCurrency: inputs.mixedCurrency,
      });
    }
    if (method === 'pb') {
      return calculatePbValuation({
        bookValuePerShare: inputs.bookValuePerShare,
        targetPb: typeof assumptions.targetPb === 'number' ? assumptions.targetPb : inputs.trailingPb,
        currency: inputs.listingCurrency ?? inputs.statementCurrency,
        mixedCurrency: inputs.mixedCurrency,
      });
    }
    if (method === 'ev_ebitda') {
      return calculateEvEbitdaValuation({
        ebitda: inputs.ebitda,
        targetMultiple:
          typeof assumptions.targetEvEbitda === 'number'
            ? assumptions.targetEvEbitda
            : inputs.trailingEvEbitda,
        netDebt: inputs.netDebt,
        sharesOutstanding: inputs.sharesOutstanding,
        currency: inputs.statementCurrency,
      });
    }
    return {
      method: 'peers' as const,
      engineVersion: VALUATION_ENGINE_VERSION,
      available: false,
      currency: inputs.statementCurrency,
      enterpriseValue: null,
      equityValue: null,
      perShareValue: null,
      details: {},
      limitations: ['Peer valuation is returned by the peers endpoint.'],
    };
  }

  async calculate(
    userId: string,
    modelId: string,
    assumptions?: Record<string, unknown>,
    options?: { useStoredSnapshot?: boolean },
  ) {
    const model = await this.get(userId, modelId);
    const inputs =
      options?.useStoredSnapshot && model.snapshot
        ? (model.snapshot as unknown as Awaited<ReturnType<typeof loadValuationInputs>>)
        : await loadValuationInputs(model.symbol, model.exchange);
    const nextAssumptions = {
      ...model.assumptions,
      ...(assumptions ?? {}),
      source: assumptions ? 'user-edited' : (model.assumptions.source ?? 'system-suggested'),
    };
    const result = this.calculateFromInputs(model.method, inputs, nextAssumptions);
    const snapshotId = crypto.randomUUID();
    const updated = {
      ...model,
      assumptions: nextAssumptions,
      snapshot: inputs as unknown as Record<string, unknown>,
      result: result as unknown as Record<string, unknown>,
      updatedAt: new Date().toISOString(),
    };
    await valuationRepository.saveCalculation(updated, snapshotId, crypto.randomUUID());
    return { model: updated, inputs, result };
  }

  async reproduce(userId: string, modelId: string) {
    return this.calculate(userId, modelId, undefined, { useStoredSnapshot: true });
  }

  async scenarios(userId: string, modelId: string) {
    const model = await this.get(userId, modelId);
    const inputs = await loadValuationInputs(model.symbol, model.exchange);
    const scenarios = (model.scenarios ?? {}) as Record<string, Record<string, unknown>>;
    const output: Record<string, unknown> = {};
    const nextScenarios: Record<string, unknown> = { ...scenarios };
    for (const key of ['bull', 'base', 'bear']) {
      const assumptionSet = scenarios[key] ?? model.assumptions;
      const result = this.calculateFromInputs('dcf', inputs, assumptionSet);
      output[key] = {
        source: assumptionSet.source ?? 'system-suggested',
        assumptions: assumptionSet,
        result,
      };
      nextScenarios[key] = { ...assumptionSet, result };
    }
    await valuationRepository.save({
      ...model,
      scenarios: nextScenarios,
      updatedAt: new Date().toISOString(),
    });
    return output;
  }

  async sensitivity(userId: string, modelId: string) {
    const model = await this.get(userId, modelId);
    const inputs = await loadValuationInputs(model.symbol, model.exchange);
    return calculateSensitivity({
      baseRevenue: inputs.revenue,
      assumptions: model.assumptions as unknown as DcfAssumptions,
      netDebt: inputs.netDebt,
      sharesOutstanding: inputs.sharesOutstanding,
      currency: inputs.statementCurrency,
    });
  }

  async peers(symbol: string, exchange: string, include: string[] = [], exclude: string[] = []) {
    const discovery = await peerDiscoveryService.discoverPeers(symbol, exchange);
    const selected = (discovery.peers ?? [])
      .map((peer) => peer.symbol)
      .filter((peerSymbol) => (include.length === 0 || include.includes(peerSymbol)) && !exclude.includes(peerSymbol));
    const comparison = await comparisonService.compareCompanies({
      symbols: [{ symbol, exchange }, ...selected.map((peerSymbol) => ({ symbol: peerSymbol, exchange }))],
      period: 'annual',
      scope: 'consolidated',
    });
    return {
      comparison,
      skippedMixedCurrency: comparison.warnings.filter((warning) => /currenc/i.test(warning)),
    };
  }

  async duplicate(userId: string, modelId: string) {
    const model = await this.get(userId, modelId);
    const now = new Date().toISOString();
    const copy = {
      ...model,
      id: crypto.randomUUID(),
      name: `${model.name} copy`,
      createdAt: now,
      updatedAt: now,
    };
    await valuationRepository.save(copy);
    if (copy.snapshot) {
      await valuationRepository.persistSnapshot(copy, crypto.randomUUID());
    }
    if (copy.result && copy.snapshot) {
      await valuationRepository.saveCalculation(copy, crypto.randomUUID(), crypto.randomUUID());
    }
    return copy;
  }

  async remove(userId: string, modelId: string) {
    const deleted = await valuationRepository.delete(modelId, userId);
    if (!deleted) throw new AppError('NOT_FOUND', 'Valuation model not found', 404);
  }
}

export const valuationStudioService = new ValuationStudioService();
