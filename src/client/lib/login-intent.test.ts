import { describe, expect, test } from 'vitest';
import {
  buildLoginSearch,
  clearLoginIntent,
  readLoginIntent,
  readLoginRequest,
  readResumeCheckout,
  sanitizeReturnTo,
  saveLoginIntent,
  stripLoginParams,
  wasOpenedInApp,
  type IntentStorage,
} from './login-intent';

const STORAGE_KEY = 'com-trua:login-intent';
const T0 = Date.parse('2026-11-30T02:00:00Z');
const MINUTE_MS = 60 * 1000;

function createMemoryStorage(initial: Record<string, string> = {}): IntentStorage {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

const BROKEN_STORAGE: IntentStorage = {
  getItem: () => {
    throw new Error('storage blocked');
  },
  setItem: () => {
    throw new Error('storage blocked');
  },
  removeItem: () => {
    throw new Error('storage blocked');
  },
};

const OUTSIDE_TARGETS: [string, unknown][] = [
  ['an absolute URL', 'https://evil.example/steal'],
  ['a scheme-relative URL', '//evil.example/steal'],
  ['a backslash trick', '/\\evil.example/steal'],
  ['dot segments that collapse into a scheme-relative URL', '/..//evil.example'],
  ['a single dot segment before a double slash', '/.//evil.example'],
  ['a dot segment before a backslash', '/./\\evil.example'],
  ['encoded dot segments before a double slash', '/%2e%2e//evil.example'],
  ['a javascript URL', 'javascript:alert(1)'],
  ['a relative path without leading slash', 'my-orders'],
  ['a path with a broken percent escape', '/orders/%E0%A4%A'],
  ['an empty string', ''],
  ['null', null],
  ['a number', 42],
];

describe('sanitizeReturnTo', () => {
  test.each(['/', '/my-orders', '/orders/abc-123/pay', '/admin/menu?date=2026-11-30#top'])(
    'keeps the in-app path %s',
    (path) => {
      expect(sanitizeReturnTo(path)).toBe(path);
    },
  );

  test.each(OUTSIDE_TARGETS)('falls back to the home page for %s', (_label, value) => {
    expect(sanitizeReturnTo(value)).toBe('/');
  });

  test.each(OUTSIDE_TARGETS)(
    'never returns a path a browser reads as another host: %s',
    (_l, v) => {
      expect(sanitizeReturnTo(v)).toMatch(/^\/(?![\\/])/);
    },
  );

  test.each([
    '/auth/callback',
    '/auth/callback?code=abc',
    '/auth/callback/extra',
    '/AUTH/CALLBACK',
    '/%61uth/callback',
    '/auth/%63allback',
  ])('never returns to the callback page itself (%s), to avoid a loop', (path) => {
    expect(sanitizeReturnTo(path)).toBe('/');
  });

  test('keeps a path that only starts like the callback path', () => {
    expect(sanitizeReturnTo('/auth/callbacks-list')).toBe('/auth/callbacks-list');
  });

  test('treats doubled slashes inside the callback path as the callback page too', () => {
    // React Router gộp các dấu `/` liền nhau nên vẫn khớp route callback.
    expect(sanitizeReturnTo('/auth//callback')).toBe('/');
  });

  test('is idempotent: sanitising an already sanitised value changes nothing', () => {
    const inputs = ['/my-orders', '/..//evil.example', '/a/../b?x=1#y', '/orders/%41bc'];

    for (const input of inputs) {
      const once = sanitizeReturnTo(input);
      expect(sanitizeReturnTo(once)).toBe(once);
    }
  });
});

describe('buildLoginSearch and readLoginRequest', () => {
  test('a plain request only carries the login flag', () => {
    expect(buildLoginSearch()).toBe('?login=1');
    expect(readLoginRequest('?login=1')).toEqual({ returnTo: '/', error: null });
  });

  test('round-trips the return path and the error', () => {
    // Arrange
    const request = { returnTo: '/orders/abc/pay', error: 'domain-not-allowed' } as const;

    // Act
    const search = buildLoginSearch(request);

    // Assert
    expect(readLoginRequest(search)).toEqual(request);
  });

  test('returns null when the URL does not ask for the login dialog', () => {
    expect(readLoginRequest('')).toBeNull();
    expect(readLoginRequest('?returnTo=%2Fadmin')).toBeNull();
    expect(readLoginRequest('?login=0')).toBeNull();
  });

  test('ignores a return path that points outside the app', () => {
    const request = readLoginRequest('?login=1&returnTo=https%3A%2F%2Fevil.example');

    expect(request?.returnTo).toBe('/');
  });

  test('ignores an error value it does not know', () => {
    const request = readLoginRequest('?login=1&loginError=%3Cscript%3E');

    expect(request?.error).toBeNull();
  });

  test('cannot be told by a link to resume a checkout after login', () => {
    // Một đường link dựng sẵn không được phép khiến người bấm tự đặt đơn sau khi đăng nhập.
    const request = readLoginRequest('?login=1&resume=1&resumeCheckout=true');

    expect(request).toEqual({ returnTo: '/', error: null });
  });
});

describe('stripLoginParams', () => {
  test('removes only the login parameters', () => {
    expect(stripLoginParams('?login=1&returnTo=%2Fadmin&loginError=login-failed')).toBe('');
    expect(stripLoginParams('?date=2026-11-30&login=1')).toBe('?date=2026-11-30');
    expect(stripLoginParams('')).toBe('');
  });
});

describe('buildLoginSearch on a page that already has query parameters', () => {
  test('keeps the page parameters and adds the login ones', () => {
    // Act
    const search = buildLoginSearch({ returnTo: '/?date=2026-11-30' }, '?date=2026-11-30');

    // Assert
    const params = new URLSearchParams(search);
    expect(params.get('date')).toBe('2026-11-30');
    expect(params.get('login')).toBe('1');
    expect(stripLoginParams(search)).toBe('?date=2026-11-30');
  });

  test('replaces login parameters left over from an earlier request', () => {
    // Act
    const search = buildLoginSearch({}, '?login=1&returnTo=%2Fadmin&loginError=login-failed');

    // Assert
    expect(search).toBe('?login=1');
  });
});

describe('navigation state flags (chỉ đi qua history state của app, không qua URL)', () => {
  test('readResumeCheckout is true only when the state explicitly asks for it', () => {
    expect(readResumeCheckout({ resumeCheckout: true })).toBe(true);
  });

  test.each([null, undefined, 'true', { resumeCheckout: 'true' }, { resumeCheckout: 1 }, {}])(
    'readResumeCheckout is false for %j',
    (state) => {
      expect(readResumeCheckout(state)).toBe(false);
    },
  );

  test('wasOpenedInApp is true only when the app itself pushed the dialog entry', () => {
    expect(wasOpenedInApp({ openedInApp: true })).toBe(true);
    expect(wasOpenedInApp({ resumeCheckout: true })).toBe(false);
    expect(wasOpenedInApp({ openedInApp: 'true' })).toBe(false);
    expect(wasOpenedInApp(null)).toBe(false);
  });
});

describe('login intent in sessionStorage', () => {
  test('reads back the intent that was saved before leaving for Google', () => {
    // Arrange
    const storage = createMemoryStorage();

    // Act
    saveLoginIntent({ returnTo: '/my-orders', resumeCheckout: true }, storage, T0);

    // Assert
    expect(readLoginIntent(storage, T0 + 9 * MINUTE_MS)).toEqual({
      returnTo: '/my-orders',
      resumeCheckout: true,
    });
  });

  test('gives the default intent when nothing was saved', () => {
    expect(readLoginIntent(createMemoryStorage(), T0)).toEqual({
      returnTo: '/',
      resumeCheckout: false,
    });
  });

  test('forgets an intent that is older than ten minutes', () => {
    // Arrange
    const storage = createMemoryStorage();
    saveLoginIntent({ returnTo: '/my-orders', resumeCheckout: true }, storage, T0);

    // Act
    const intent = readLoginIntent(storage, T0 + 11 * MINUTE_MS);

    // Assert
    expect(intent).toEqual({ returnTo: '/', resumeCheckout: false });
  });

  test('forgets the intent once cleared', () => {
    // Arrange
    const storage = createMemoryStorage();
    saveLoginIntent({ returnTo: '/my-orders', resumeCheckout: true }, storage, T0);

    // Act
    clearLoginIntent(storage);

    // Assert
    expect(readLoginIntent(storage, T0)).toEqual({ returnTo: '/', resumeCheckout: false });
  });

  test.each([
    ['broken JSON', '{not json'],
    ['a non-object', '"hello"'],
    ['missing its timestamp', '{"returnTo":"/my-orders","resumeCheckout":true}'],
    [
      'dated in the future',
      `{"returnTo":"/my-orders","resumeCheckout":true,"savedAt":${T0 + MINUTE_MS}}`,
    ],
  ])('does not trust stored data that is %s', (_label, stored) => {
    // Arrange
    const storage = createMemoryStorage({ [STORAGE_KEY]: stored });

    // Act
    const intent = readLoginIntent(storage, T0);

    // Assert
    expect(intent).toEqual({ returnTo: '/', resumeCheckout: false });
  });

  test('only resumes a checkout when the stored flag is exactly true', () => {
    // Arrange
    const stored = `{"returnTo":"/my-orders","resumeCheckout":"yes","savedAt":${T0}}`;
    const storage = createMemoryStorage({ [STORAGE_KEY]: stored });

    // Act
    const intent = readLoginIntent(storage, T0);

    // Assert
    expect(intent).toEqual({ returnTo: '/my-orders', resumeCheckout: false });
  });

  test('sanitises a stored return path that points outside the app', () => {
    // Arrange
    const stored = `{"returnTo":"https://evil.example","resumeCheckout":true,"savedAt":${T0}}`;
    const storage = createMemoryStorage({ [STORAGE_KEY]: stored });

    // Act
    const intent = readLoginIntent(storage, T0);

    // Assert
    expect(intent.returnTo).toBe('/');
  });

  test('keeps working when the browser blocks sessionStorage', () => {
    expect(() =>
      saveLoginIntent({ returnTo: '/my-orders', resumeCheckout: false }, BROKEN_STORAGE, T0),
    ).not.toThrow();
    expect(readLoginIntent(BROKEN_STORAGE, T0)).toEqual({ returnTo: '/', resumeCheckout: false });
    expect(() => clearLoginIntent(BROKEN_STORAGE)).not.toThrow();
  });
});
