import { describe, expect, test } from 'vitest';
import worker, { app } from './index';

describe('GET /api/health', () => {
  test('returns ok inside the data envelope without requiring auth', async () => {
    // Act
    const res = await app.request('/api/health');

    // Assert
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { ok: true } });
  });
});

describe('any other /api route', () => {
  test('rejects a request without a token with the UNAUTHORIZED envelope', async () => {
    // Act
    const res = await app.request('/api/does-not-exist');

    // Assert
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'UNAUTHORIZED' } });
  });
});

describe('worker default export', () => {
  test('serves /api/health through the fetch handler the runtime calls', async () => {
    // Act
    const res = await worker.fetch(new Request('http://localhost/api/health'));

    // Assert
    expect(res.status).toBe(200);
  });

  test('has a scheduled handler so the declared cron trigger does not fail', () => {
    // Act + Assert
    expect(() => worker.scheduled()).not.toThrow();
  });
});
