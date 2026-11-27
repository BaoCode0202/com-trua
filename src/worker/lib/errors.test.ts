import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { handleError } from './errors';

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

  test('keeps the status of an HTTPException instead of masking it as 500', async () => {
    // Arrange
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rejectingApp = new Hono()
      .get('/private', () => {
        throw new HTTPException(401);
      })
      .onError(handleError);

    // Act
    const res = await rejectingApp.request('/private');

    // Assert
    expect(res.status).toBe(401);
    expect(logged).not.toHaveBeenCalled();
  });
});
