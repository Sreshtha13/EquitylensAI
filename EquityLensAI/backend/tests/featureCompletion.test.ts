import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { classifyQuoteFreshness, isRetrievedAtStale } from '../src/market/freshness.js';
import { alertConditionEvaluator } from '../src/alerts/evaluators/alertConditionEvaluator.js';
import type { AlertRule } from '@equitylensai/shared';

describe('Existing feature completion', () => {
  const app = createApp();

  it('classifies aged quotes as stale instead of live', () => {
    const observedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    expect(classifyQuoteFreshness(observedAt)).toEqual({ freshness: 'stale', isStale: true });
  });

  it('marks news stale from retrieve age', () => {
    const old = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    expect(isRetrievedAtStale(old)).toBe(true);
    expect(isRetrievedAtStale(new Date().toISOString())).toBe(false);
  });

  it('rejects admin routes for authenticated non-admin users', async () => {
    const res = await request(app)
      .get('/api/v1/admin/ingestion/jobs')
      .set('x-test-user-id', 'regular-user');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows admin routes for test admin users', async () => {
    const res = await request(app)
      .get('/api/v1/admin/providers/health')
      .set('x-test-user-id', 'admin-user')
      .set('x-test-admin', 'true');
    expect([200, 503]).toContain(res.status);
  });

  it('rejects unauthenticated calendar ingest', async () => {
    const res = await request(app).get('/api/v1/calendar/events/ingest/RELIANCE');
    expect(res.status).toBe(401);
  });

  it('rejects calendar ingest for authenticated non-admin users', async () => {
    const res = await request(app)
      .post('/api/v1/calendar/events/ingest/RELIANCE')
      .set('x-test-user-id', 'regular-user');
    expect(res.status).toBe(403);
  });

  it('rejects news ingest for authenticated non-admin users', async () => {
    const res = await request(app)
      .post('/api/v1/news/ingest')
      .set('x-test-user-id', 'regular-user');
    expect(res.status).toBe(403);
  });

  it('honors quarterly period on the statements endpoint contract', async () => {
    const res = await request(app).get('/api/v1/financial/AAPL/statements?period=quarterly');
    expect([200, 502]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.data.period).toBe('quarterly');
      expect(Array.isArray(res.body.data.statements)).toBe(true);
    }
  });

  it('evaluates corporate event alerts against calendar context', () => {
    const rule: AlertRule = {
      id: 'ca-rule',
      userId: 'user-1',
      name: 'Dividend window',
      alertType: 'corporate_event',
      symbol: 'RELIANCE',
      exchange: 'NSE',
      ruleConfig: { type: 'corporate_event', daysBefore: 10, eventTypes: ['dividend'] },
      enabled: true,
      cooldownMinutes: 60,
      lastEvaluatedAt: null,
      lastObservationAt: null,
      lastObservedValue: null,
      lastTriggeredAt: null,
      lastState: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const eventDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const outcome = alertConditionEvaluator.evaluate(rule, {
      corporateEvents: [
        {
          symbol: 'RELIANCE',
          exchange: 'NSE',
          eventType: 'dividend',
          eventDate,
          title: 'Dividend',
        },
      ],
    });
    expect(outcome.triggered).toBe(true);
  });
});
