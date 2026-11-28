import { describe, expect, test } from 'vitest';
import {
  MAX_VISIBLE_TOASTS,
  TOAST_KINDS,
  toastDurationMs,
  toastRole,
  type ToastKind,
} from './toast-kinds';

describe('toastDurationMs', () => {
  test.each<[ToastKind, number]>([
    ['success', 4000],
    ['info', 4000],
    ['warning', 6000],
    ['neutral', 4000],
  ])('hides a %s toast after %i ms', (kind, expected) => {
    expect(toastDurationMs(kind)).toBe(expected);
  });

  test('keeps an error toast until the user closes it', () => {
    expect(toastDurationMs('error')).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('toastRole', () => {
  test('announces an error toast as an alert', () => {
    expect(toastRole('error')).toBe('alert');
  });

  test.each(TOAST_KINDS.filter((kind) => kind !== 'error'))(
    'announces a %s toast politely as a status',
    (kind) => {
      expect(toastRole(kind)).toBe('status');
    },
  );
});

describe('toast limits', () => {
  test('shows at most three toasts at once', () => {
    expect(MAX_VISIBLE_TOASTS).toBe(3);
  });

  test('defines exactly the five kinds of the design', () => {
    expect([...TOAST_KINDS]).toEqual(['success', 'info', 'warning', 'neutral', 'error']);
  });
});
