import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createHash } from 'node:crypto';
import { SEED_INSTRUMENTS } from '../src/market/instruments/seedData.js';

function syntheticId(exchange: string, symbol: string): string {
  const digest = createHash('sha256').update(`${exchange}:${symbol}`).digest('hex').slice(0, 12);
  return `00000000-0000-4000-8000-${digest}`;
}

describe('Canonical Instruments API', () => {
  const app = createApp();

  describe('GET /api/v1/instruments', () => {
    it('returns 400 when q is missing', async () => {
      const res = await request(app).get('/api/v1/instruments');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns canonical instruments for search query', async () => {
      const res = await request(app).get('/api/v1/instruments?q=RELIANCE');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBeGreaterThan(0);
      expect(res.body.data.items[0].id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
      expect(res.body.data.items[0].listings.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/v1/instruments/:id', () => {
    it('returns 400 for invalid uuid', async () => {
      const res = await request(app).get('/api/v1/instruments/not-a-uuid');
      expect(res.status).toBe(400);
    });

    it('returns seed instrument by synthetic canonical id', async () => {
      const reliance = SEED_INSTRUMENTS.find((s) => s.symbol === 'RELIANCE');
      expect(reliance).toBeDefined();
      const id = syntheticId(reliance!.exchange, reliance!.symbol);
      const res = await request(app).get(`/api/v1/instruments/${id}`);
      expect(res.status).toBe(200);
      expect(res.body.data.companyName).toBe(reliance!.name);
    });
  });

  describe('GET /api/v1/data/providers', () => {
    it('returns registry and market providers', async () => {
      const res = await request(app).get('/api/v1/data/providers');
      expect(res.status).toBe(200);
      expect(res.body.data.registry).toBeInstanceOf(Array);
      expect(res.body.data.marketProviders).toBeInstanceOf(Array);
      expect(res.body.data.health).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/v1/instruments/:id/shareholding', () => {
    it('returns 503 or announcements-only payload without fabricated percentages', async () => {
      const reliance = SEED_INSTRUMENTS.find((s) => s.symbol === 'RELIANCE');
      const id = syntheticId(reliance!.exchange, reliance!.symbol);
      const res = await request(app).get(`/api/v1/instruments/${id}/shareholding`);
      expect([200, 503]).toContain(res.status);
      if (res.status === 200) {
        expect(res.body.data.structuredPattern).toBeNull();
        expect(res.body.data.availability).toBe('announcements_only');
        expect(res.body.data.relatedAnnouncements).toBeInstanceOf(Array);
      } else {
        expect(res.body.success).toBe(false);
      }
    });
  });

  describe('GET /api/v1/instruments/:id/quote', () => {
    it('returns quote for canonical instrument', async () => {
      const reliance = SEED_INSTRUMENTS.find((s) => s.symbol === 'RELIANCE');
      const id = syntheticId(reliance!.exchange, reliance!.symbol);
      const res = await request(app).get(`/api/v1/instruments/${id}/quote?exchange=NSE`);
      expect([200, 502]).toContain(res.status);
      if (res.status === 200) {
        expect(res.body.data.instrumentId).toBe(id);
        expect(res.body.data).toHaveProperty('reconciliationStatus');
      }
    });
  });
});