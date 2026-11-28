import { describe, expect, test } from 'vitest';
import { errorCodeFromRpcMessage, errorMessage } from './errors';

describe('errorCodeFromRpcMessage', () => {
  test('recognises the menu codes raised by the database functions', () => {
    expect(errorCodeFromRpcMessage('MENU_NOT_DRAFT')).toBe('MENU_NOT_DRAFT');
    expect(errorCodeFromRpcMessage('MENU_EMPTY')).toBe('MENU_EMPTY');
    expect(errorCodeFromRpcMessage('MENU_PAST_CUTOFF')).toBe('MENU_PAST_CUTOFF');
    expect(errorCodeFromRpcMessage('MENU_NOT_FOUND')).toBe('MENU_NOT_FOUND');
    expect(errorCodeFromRpcMessage('MENU_NOT_OPEN')).toBe('MENU_NOT_OPEN');
    expect(errorCodeFromRpcMessage('MENU_SHOP_CLOSED')).toBe('MENU_SHOP_CLOSED');
    expect(errorCodeFromRpcMessage('MENU_READ_ONLY')).toBe('MENU_READ_ONLY');
  });

  test('returns null for anything else, so it is treated as an unexpected failure', () => {
    expect(errorCodeFromRpcMessage('connection reset')).toBeNull();
    expect(errorCodeFromRpcMessage('')).toBeNull();
  });
});

describe('errorMessage', () => {
  test('gives friendly Vietnamese text for known codes', () => {
    expect(errorMessage('MENU_EMPTY')).toContain('chưa có món nào đang bán');
    expect(errorMessage('MENU_NOT_OPEN')).toBe('Mâm đã chốt rồi, hẹn mai nhé!');
    expect(errorMessage('NETWORK_ERROR')).toBe('Mất kết nối mạng');
  });

  test('falls back to a generic message for an unknown code', () => {
    expect(errorMessage('SOMETHING_NEW')).toBe('Có lỗi xảy ra, bạn thử lại sau ít phút nhé.');
  });
});
