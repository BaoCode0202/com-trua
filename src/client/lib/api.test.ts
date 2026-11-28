import { afterEach, describe, expect, test, vi } from 'vitest';
import { ApiError, postApi, readApiResult } from './api';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('postApi', () => {
  test('sends the access token and returns the data', async () => {
    // Arrange
    const fetchMock = vi.fn(async () => Response.json({ data: { id: 5 } }));
    vi.stubGlobal('fetch', fetchMock);

    // Act
    const data = await postApi<{ id: number }>('/admin/menus/5/publish', 'token-123');

    // Assert
    expect(data).toEqual({ id: 5 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/admin/menus/5/publish');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ Authorization: 'Bearer token-123' });
  });

  test('sends a JSON body when one is given', async () => {
    // Arrange
    const fetchMock = vi.fn(async () => Response.json({ data: { id: 'o1' } }));
    vi.stubGlobal('fetch', fetchMock);

    // Act
    await postApi('/orders', 'token-123', { menuId: 5 });

    // Assert
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toEqual({
      Authorization: 'Bearer token-123',
      'Content-Type': 'application/json',
    });
    expect(init.body).toBe('{"menuId":5}');
  });

  test('refuses without a token and does not call the server', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(postApi('/x', undefined)).rejects.toThrowError(new ApiError('UNAUTHORIZED'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('reports a network failure as NETWORK_ERROR', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    await expect(postApi('/x', 'token')).rejects.toThrowError(new ApiError('NETWORK_ERROR'));
  });

  test('reports a non-JSON error page as INTERNAL_ERROR', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>502</html>', { status: 502 })),
    );

    await expect(postApi('/x', 'token')).rejects.toThrowError(new ApiError('INTERNAL_ERROR'));
  });

  test('passes the business error code through', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ error: { code: 'MENU_EMPTY' } }, { status: 409 })),
    );

    await expect(postApi('/x', 'token')).rejects.toThrowError(new ApiError('MENU_EMPTY'));
  });
});

describe('readApiResult', () => {
  test('returns the data of a successful response', () => {
    expect(readApiResult(200, { data: { id: 5 } })).toEqual({ id: 5 });
  });

  test('throws an ApiError with the code of an error response', () => {
    expect(() => readApiResult(409, { error: { code: 'MENU_EMPTY' } })).toThrowError(
      new ApiError('MENU_EMPTY'),
    );
  });

  test('keeps the details of an error, such as the dish that just sold out', () => {
    const body = { error: { code: 'SOLD_OUT', details: { menuItemId: 12 } } };

    let caught: unknown;
    try {
      readApiResult(409, body);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).code).toBe('SOLD_OUT');
    expect((caught as ApiError).details).toEqual({ menuItemId: 12 });
  });

  test('ignores malformed details', () => {
    const body = { error: { code: 'SOLD_OUT', details: { menuItemId: 'twelve' } } };

    expect(() => readApiResult(409, body)).toThrowError(ApiError);
    try {
      readApiResult(409, body);
    } catch (error) {
      expect((error as ApiError).details).toEqual({});
    }
  });

  test.each([
    ['an error response without a body', 502, null],
    ['an error body with no code', 500, { error: {} }],
    ['a success status with a malformed body', 200, { nope: true }],
    ['a non-object body', 500, 'Internal Server Error'],
  ])('treats %s as INTERNAL_ERROR', (_label, status, body) => {
    expect(() => readApiResult(status, body)).toThrowError(new ApiError('INTERNAL_ERROR'));
  });
});
