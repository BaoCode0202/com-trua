import { describe, expect, test, vi } from 'vitest';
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

  test('hands the cron job to waitUntil, and a missing config fails that run, not the handler', async () => {
    // Arrange
    const waitUntil = vi.fn();
    const ctx = {
      waitUntil,
      passThroughOnException: () => {},
      props: {},
    } as unknown as ExecutionContext;

    // Act
    worker.scheduled({} as ScheduledController, {} as Env, ctx);

    // Assert
    expect(waitUntil).toHaveBeenCalledTimes(1);
    await expect(waitUntil.mock.calls[0]?.[0]).rejects.toThrow('Thiếu SUPABASE_URL');
  });
});
