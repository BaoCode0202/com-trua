import { describe, expect, test } from 'vitest';
import { errorCodeFromRpcMessage, errorMessage, parseRpcError } from './errors';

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

describe('parseRpcError', () => {
  test.each([
    'SHOP_CLOSED',
    'MENU_NOT_OPEN',
    'INVALID_QTY',
    'TOO_MANY_ORDERS',
    'HAS_PENDING_ORDER',
    'NOT_CANCELLABLE',
    'NEED_REFUND_ACCOUNT',
  ])('recognises the order code %s raised by create_order or cancel_order', (code) => {
    expect(parseRpcError(code)).toEqual({ code });
  });

  test('reads the dish id out of SOLD_OUT:<id>', () => {
    expect(parseRpcError('SOLD_OUT:13')).toEqual({ code: 'SOLD_OUT', menuItemId: 13 });
  });

  test.each([
    ['a zero id', 'SOLD_OUT:0'],
    ['an id longer than 16 digits', `SOLD_OUT:${'9'.repeat(17)}`],
    ['text after the id', 'SOLD_OUT:13 extra'],
    ['a missing id', 'SOLD_OUT:'],
    ['the bare code without an id', 'SOLD_OUT'],
  ])('does not trust a SOLD_OUT message with %s', (_label, message) => {
    expect(parseRpcError(message)).toBeNull();
  });

  test('ignores codes the database never raises, such as RATE_LIMITED', () => {
    expect(parseRpcError('RATE_LIMITED')).toBeNull();
  });
});

describe('errorMessage', () => {
  test('gives friendly Vietnamese text for known codes', () => {
    expect(errorMessage('MENU_EMPTY')).toContain('chưa có món nào đang bán');
    expect(errorMessage('MENU_NOT_OPEN')).toBe('Mâm đã chốt rồi, hẹn mai nhé!');
    expect(errorMessage('NETWORK_ERROR')).toBe('Mất kết nối mạng');
    expect(errorMessage('SHOP_CLOSED')).toBe('Hôm nay quán nghỉ rồi, hẹn bạn hôm khác nhé!');
    expect(errorMessage('RATE_LIMITED')).toBe('Từ từ thôi, thử lại sau ít giây nhé.');
  });

  test('quotes the current limits from the settings', () => {
    expect(errorMessage('INVALID_QTY', { maxQtyPerOrder: 8 })).toBe(
      'Mỗi đơn tối đa 8 suất thôi nhé.',
    );
    expect(errorMessage('TOO_MANY_ORDERS', { maxOrdersPerDay: 3 })).toBe(
      'Hôm nay bạn đặt đủ 3 đơn rồi.',
    );
  });

  test('still explains a limit error when the limits are unknown', () => {
    expect(errorMessage('INVALID_QTY')).toBe('Số suất trong đơn chưa hợp lệ, bạn xem lại mâm nhé.');
    expect(errorMessage('TOO_MANY_ORDERS')).toBe('Hôm nay bạn đặt đủ số đơn rồi.');
  });

  test('falls back to a generic message for an unknown code', () => {
    expect(errorMessage('SOMETHING_NEW')).toBe('Có lỗi xảy ra, bạn thử lại sau ít phút nhé.');
  });
});
