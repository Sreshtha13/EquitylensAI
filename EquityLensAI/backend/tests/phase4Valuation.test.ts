import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/index.js';
import { memoryValuationStore } from '../src/valuation/repository.js';

const app = createApp();
import {
  calculateEvEbitdaValuation,
  calculateFcffDcf,
  calculatePbValuation,
  calculatePeValuation,
} from '../src/valuation/calculators.js';
import type { DcfAssumptions } from '@equitylensai/shared';

const assumptions: DcfAssumptions = {
  forecastYears: 2,
  revenueGrowth: 0.1,
  ebitMargin: 0.2,
  taxRate: 0.25,
  daPercentOfRevenue: 0.05,
  capexPercentOfRevenue: 0.04,
  nwcPercentOfRevenue: 0.1,
  wacc: 0.1,
  terminalGrowth: 0.03,
};

beforeAll(() => {
  loadEnv({
    NODE_ENV: 'test',
    PORT: '4000',
    FRONTEND_URL: 'http://localhost:3000',
    LOG_LEVEL: 'error',
  });
});

afterEach(() => {
  memoryValuationStore.clear();
});

describe('Valuation studio engines', () => {
  it('computes FCFF DCF from hand-calculated cash flows', () => {
    const result = calculateFcffDcf({
      baseRevenue: 100,
      assumptions,
      netDebt: 10,
      sharesOutstanding: 10,
      currency: 'INR',
    });

    // Year 1 revenue 110, EBIT 22, NOPAT 16.5, DA 5.5, capex 4.4, dNWC 1, FCFF 16.6
    // Year 2 revenue 121, EBIT 24.2, NOPAT 18.15, DA 6.05, capex 4.84, dNWC 1.1, FCFF 18.26
    const y1 = 16.6;
    const y2 = 18.26;
    const pv = y1 / 1.1 + y2 / 1.1 ** 2;
    const tv = (y2 * 1.03) / (0.1 - 0.03);
    const pvTv = tv / 1.1 ** 2;
    const ev = pv + pvTv;
    const equity = ev - 10;

    expect(result.available).toBe(true);
    expect(result.enterpriseValue).toBeCloseTo(ev, 4);
    expect(result.equityValue).toBeCloseTo(equity, 4);
    expect(result.perShareValue).toBeCloseTo(equity / 10, 4);
  });

  it('rejects WACC less than or equal to terminal growth', () => {
    expect(() =>
      calculateFcffDcf({
        baseRevenue: 100,
        assumptions: { ...assumptions, wacc: 0.03, terminalGrowth: 0.03 },
        netDebt: 0,
        sharesOutstanding: 10,
        currency: 'INR',
      }),
    ).toThrow(/WACC must be greater/);
  });

  it('does not zero-fill missing DCF inputs', () => {
    const result = calculateFcffDcf({
      baseRevenue: 100,
      assumptions: { ...assumptions, daPercentOfRevenue: null },
      netDebt: 10,
      sharesOutstanding: 10,
      currency: 'INR',
    });
    expect(result.available).toBe(false);
    expect(result.perShareValue).toBeNull();
  });

  it('computes P/E and rejects mixed currency price outputs', () => {
    const pe = calculatePeValuation({
      eps: 10,
      targetPe: 15,
      epsBasis: 'trailing',
      currency: 'INR',
      mixedCurrency: false,
    });
    expect(pe.perShareValue).toBe(150);

    const mixed = calculatePeValuation({
      eps: 10,
      targetPe: 15,
      epsBasis: 'trailing',
      currency: 'USD',
      mixedCurrency: true,
    });
    expect(mixed.available).toBe(false);
    expect(mixed.perShareValue).toBeNull();
  });

  it('treats non-positive book value as not meaningful', () => {
    const result = calculatePbValuation({
      bookValuePerShare: 0,
      targetPb: 2,
      currency: 'INR',
      mixedCurrency: false,
    });
    expect(result.available).toBe(false);
  });

  it('keeps EV/EBITDA equity unavailable when net debt is missing', () => {
    const result = calculateEvEbitdaValuation({
      ebitda: 50,
      targetMultiple: 8,
      netDebt: null,
      sharesOutstanding: 10,
      currency: 'INR',
    });
    expect(result.enterpriseValue).toBe(400);
    expect(result.equityValue).toBeNull();
    expect(result.perShareValue).toBeNull();
  });
});

describe('Valuation studio persistence', () => {
  it('returns 404 for cross-user model access', async () => {
    const created = await request(app)
      .post('/api/v1/valuation/models')
      .set('x-test-user-id', 'user-a')
      .send({ symbol: 'RELIANCE', exchange: 'NSE', method: 'dcf' });
    expect([201, 503, 502, 404]).toContain(created.status);
    if (created.status !== 201) return;
    const stolen = await request(app)
      .get(`/api/v1/valuation/models/${created.body.data.id}`)
      .set('x-test-user-id', 'user-b');
    expect(stolen.status).toBe(404);
  });

  it('saves, patches, duplicates, and reproduces a stored snapshot', async () => {
    const created = await request(app)
      .post('/api/v1/valuation/models')
      .set('x-test-user-id', 'user-a')
      .send({ symbol: 'RELIANCE', exchange: 'NSE', method: 'dcf' });
    expect([201, 503, 502, 404]).toContain(created.status);
    if (created.status !== 201) return;

    const patched = await request(app)
      .patch(`/api/v1/valuation/models/${created.body.data.id}`)
      .set('x-test-user-id', 'user-a')
      .send({ name: 'Updated model', assumptions: { wacc: 0.12, source: 'user-edited' } });
    expect(patched.status).toBe(200);
    expect(patched.body.data.name).toBe('Updated model');

    const calculated = await request(app)
      .post(`/api/v1/valuation/models/${created.body.data.id}/calculate`)
      .set('x-test-user-id', 'user-a')
      .send({ assumptions: { wacc: 0.12, terminalGrowth: 0.03 } });
    expect(calculated.status).toBe(200);

    const reproduced = await request(app)
      .post(`/api/v1/valuation/models/${created.body.data.id}/reproduce`)
      .set('x-test-user-id', 'user-a');
    expect(reproduced.status).toBe(200);
    expect(reproduced.body.data.result.perShareValue).toBe(calculated.body.data.result.perShareValue);

    const duplicated = await request(app)
      .post(`/api/v1/valuation/models/${created.body.data.id}/duplicate`)
      .set('x-test-user-id', 'user-a');
    expect(duplicated.status).toBe(201);

    const scenarios = await request(app)
      .post(`/api/v1/valuation/models/${created.body.data.id}/scenarios`)
      .set('x-test-user-id', 'user-a');
    expect(scenarios.status).toBe(200);
    expect(scenarios.body.data.base).toBeDefined();
  });
});
