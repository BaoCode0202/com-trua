import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { BusinessError, handleError } from './errors';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('handleError', () => {
  test('logs the error and returns INTERNAL_ERROR without leaking details', async () => {
    // Arrange
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failure = new Error('secret database detail');
    const failingApp = new Hono()
      .get('/boom', () => {
        throw failure;
      })
      .onError(handleError);

    // Act
    const res = await failingApp.request('/boom');
    const text = await res.text();

    // Assert
    expect(res.status).toBe(500);
    expect(JSON.parse(text)).toEqual({ error: { code: 'INTERNAL_ERROR' } });
    expect(text).not.toContain('secret database detail');
    expect(logged).toHaveBeenCalledWith(failure);
  });

  test('returns a business error as 409 with its details, without logging', async () => {
    // Arrange
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const soldOutApp = new Hono()
      .post('/orders', () => {
        throw new BusinessError('SOLD_OUT', { menuItemId: 12 });
      })
      .onError(handleError);

    // Act
    const res = await soldOutApp.request('/orders', { method: 'POST' });

    // Assert
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: 'SOLD_OUT', details: { menuItemId: 12 } } });
    expect(logged).not.toHaveBeenCalled();
  });

  test.each([
    [400, 'BAD_REQUEST'],
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [422, 'BAD_REQUEST'],
  ] as const)(
    'keeps the status of an HTTPException %i and wraps it as %s without logging',
    async (status, code) => {
      // Arrange
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
      const rejectingApp = new Hono()
        .get('/private', () => {
          throw new HTTPException(status, { message: 'internal reason' });
        })
        .onError(handleError);

      // Act
      const res = await rejectingApp.request('/private');
      const text = await res.text();

      // Assert
      expect(res.status).toBe(status);
      expect(JSON.parse(text)).toEqual({ error: { code } });
      expect(text).not.toContain('internal reason');
      expect(logged).not.toHaveBeenCalled();
    },
  );

  test('logs an HTTPException with a 5xx status as a server error', async () => {
    // Arrange
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failure = new HTTPException(503);
    const failingApp = new Hono()
      .get('/down', () => {
        throw failure;
      })
      .onError(handleError);

    // Act
    const res = await failingApp.request('/down');

    // Assert
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: { code: 'INTERNAL_ERROR' } });
    expect(logged).toHaveBeenCalledWith(failure);
  });
});
