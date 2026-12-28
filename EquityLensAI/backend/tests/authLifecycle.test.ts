import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { memoryStore } from '../src/db/userRepository.js';
import { loadEnv, resetEnvCache } from '../src/config/index.js';
import { resetAuthTestState } from '../src/services/authService.js';

describe('Authentication lifecycle', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      FRONTEND_URL: 'http://localhost:3000',
    });
    memoryStore.clear();
    resetAuthTestState();
    app = createApp();
  });

  afterEach(() => {
    memoryStore.clear();
    resetAuthTestState();
    resetEnvCache();
  });

  it('rejects invalid credentials and missing session tokens', async () => {
    await request(app).post('/api/v1/auth/register').send({
      email: 'known@example.com',
      password: 'Password123!',
    });

    const unknownUser = await request(app).post('/api/v1/auth/login').send({
      email: 'missing@example.com',
      password: 'Password123!',
    });
    expect(unknownUser.status).toBe(401);

    const wrongPassword = await request(app).post('/api/v1/auth/login').send({
      email: 'known@example.com',
      password: 'WrongPassword123!',
    });
    expect(wrongPassword.status).toBe(401);

    const sessionRes = await request(app).get('/api/v1/auth/session');
    expect(sessionRes.status).toBe(401);

    const expiredRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', 'Bearer expired-or-invalid');
    expect(expiredRes.status).toBe(401);
  });

  it('creates a session, serves protected routes, and rejects access after logout token removal', async () => {
    const registerRes = await request(app).post('/api/v1/auth/register').send({
      email: 'lifecycle@example.com',
      password: 'Password123!',
      displayName: 'Lifecycle User',
    });
    expect(registerRes.status).toBe(201);
    const token = registerRes.body.data.session.accessToken as string;

    const sessionRes = await request(app)
      .get('/api/v1/auth/session')
      .set('Authorization', `Bearer ${token}`);
    expect(sessionRes.status).toBe(200);

    const watchlistsRes = await request(app)
      .get('/api/v1/watchlists')
      .set('Authorization', `Bearer ${token}`);
    expect(watchlistsRes.status).toBe(200);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await request(app).get('/api/v1/watchlists');
    expect(afterLogout.status).toBe(401);

    const reused = await request(app)
      .get('/api/v1/auth/session')
      .set('Authorization', `Bearer ${token}`);
    expect(reused.status).toBe(401);
  });

  it('logs in with valid credentials and refreshes the session', async () => {
    await request(app).post('/api/v1/auth/register').send({
      email: 'refresh@example.com',
      password: 'Password123!',
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'refresh@example.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    const refreshToken = loginRes.body.data.session.refreshToken as string;
    expect(refreshToken).toBeTruthy();

    const refreshRes = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
    expect(refreshRes.status).toBe(200);
    const nextToken = refreshRes.body.data.session.accessToken as string;

    const sessionRes = await request(app)
      .get('/api/v1/auth/session')
      .set('Authorization', `Bearer ${nextToken}`);
    expect(sessionRes.status).toBe(200);
  });

  it('rejects an invalid refresh token', async () => {
    const res = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: 'expired-refresh-token',
    });
    expect(res.status).toBe(401);
  });

  it('accepts a password recovery request without revealing account existence', async () => {
    const res = await request(app).post('/api/v1/auth/forgot-password').send({
      email: 'nobody@example.com',
    });
    expect(res.status).toBe(200);
    expect(res.body.data.message).toMatch(/if an account exists/i);
  });

  it('rejects password reset with an invalid recovery token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .set('Authorization', 'Bearer invalid-recovery-token')
      .send({ password: 'Password123!' });
    expect(res.status).toBe(503);
  });

  it('rejects password reset without a recovery token', async () => {
    const res = await request(app).post('/api/v1/auth/reset-password').send({
      password: 'Password123!',
    });
    expect(res.status).toBe(401);
  });

  it('does not treat an unauthenticated ingest trigger as authorized', async () => {
    const newsIngest = await request(app).post('/api/v1/news/ingest');
    const stocksIngest = await request(app).post('/api/v1/stocks/ingest');
    expect(newsIngest.status).toBe(401);
    expect(stocksIngest.status).toBe(401);
  });
});
