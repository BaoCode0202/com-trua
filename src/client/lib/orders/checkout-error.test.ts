import { describe, expect, test } from 'vitest';
import { ApiError } from '@client/lib/api';
import { classifyCheckoutError } from './checkout-error';

const LIMITS = { maxQtyPerOrder: 10, maxOrdersPerDay: 5 };

describe('classifyCheckoutError', () => {
  test('opens the sold-out dialog for the dish named by the server', () => {
    const error = new ApiError('SOLD_OUT', { menuItemId: 12 });

    expect(classifyCheckoutError(error, LIMITS)).toEqual({ kind: 'sold-out', menuItemId: 12 });
  });

  test('still opens the sold-out dialog when the server did not say which dish', () => {
    expect(classifyCheckoutError(new ApiError('SOLD_OUT'), LIMITS)).toEqual({
      kind: 'sold-out',
      menuItemId: null,
    });
  });

  test('opens the pending-order dialog', () => {
    expect(classifyCheckoutError(new ApiError('HAS_PENDING_ORDER'), LIMITS)).toEqual({
      kind: 'pending-order',
    });
  });

  test.each([
    ['MENU_NOT_OPEN', 'Mâm đã chốt rồi, hẹn mai nhé!'],
    ['SHOP_CLOSED', 'Hôm nay quán nghỉ rồi, hẹn bạn hôm khác nhé!'],
  ])('reloads the menu after %s', (code, message) => {
    expect(classifyCheckoutError(new ApiError(code), LIMITS)).toEqual({
      kind: 'menu-changed',
      message,
    });
  });

  test('offers a retry when the network dropped', () => {
    expect(classifyCheckoutError(new ApiError('NETWORK_ERROR'), LIMITS)).toEqual({
      kind: 'retryable',
      message: 'Mất kết nối mạng',
    });
  });

  test('uses the current limits from the settings in the message', () => {
    expect(classifyCheckoutError(new ApiError('INVALID_QTY'), LIMITS)).toEqual({
      kind: 'message',
      message: 'Mỗi đơn tối đa 10 suất thôi nhé.',
    });
    expect(classifyCheckoutError(new ApiError('TOO_MANY_ORDERS'), LIMITS)).toEqual({
      kind: 'message',
      message: 'Hôm nay bạn đặt đủ 5 đơn rồi.',
    });
  });

  test('explains rate limiting', () => {
    expect(classifyCheckoutError(new ApiError('RATE_LIMITED'), LIMITS)).toEqual({
      kind: 'message',
      message: 'Từ từ thôi, thử lại sau ít giây nhé.',
    });
  });

  test('falls back to a generic message for anything else', () => {
    expect(classifyCheckoutError(new Error('boom'), LIMITS)).toEqual({
      kind: 'message',
      message: 'Có lỗi xảy ra, bạn thử lại sau ít phút nhé.',
    });
  });
});
