import { describe, expect, test } from 'vitest';
import { ApiError } from './api';
import { describeError } from './describe-error';

describe('describeError', () => {
  test('uses the shared message for an API error code', () => {
    expect(describeError(new ApiError('MENU_EMPTY'))).toContain('chưa có món nào đang bán');
  });

  test('explains a duplicate dish name', () => {
    const error = {
      code: '23505',
      message: 'duplicate key value violates unique constraint "dishes_name_key"',
    };

    expect(describeError(error)).toBe('Đã có món trùng tên này rồi (có thể là món đã lưu trữ).');
  });

  test('explains adding a dish that is already in the menu', () => {
    const error = {
      code: '23505',
      message:
        'duplicate key value violates unique constraint "daily_menu_items_menu_id_dish_id_key"',
    };

    expect(describeError(error)).toBe('Món này đã có trong menu rồi.');
  });

  test('does not blame existing orders for an unrelated foreign key error when adding a dish', () => {
    const error = {
      code: '23503',
      message:
        'insert or update on table "daily_menu_items" violates foreign key constraint "daily_menu_items_dish_id_fkey"',
    };

    expect(describeError(error)).toBe('Có lỗi xảy ra, bạn thử lại sau ít phút nhé.');
  });

  test('explains a write the database refused for lack of permission', () => {
    const error = { code: '42501', message: 'permission denied for table daily_menus' };

    expect(describeError(error)).toBe('Bạn không có quyền làm việc này.');
  });

  test('asks to log in again when the session token expired', () => {
    const error = { code: 'PGRST301', message: 'JWT expired' };

    expect(describeError(error)).toBe('Phiên đăng nhập đã hết, bạn đăng nhập lại nhé.');
  });

  test('explains removing a dish that someone already ordered', () => {
    const error = {
      code: '23503',
      message:
        'update or delete on table "daily_menu_items" violates foreign key constraint "order_items_menu_item_id_fkey" on table "order_items"',
    };

    expect(describeError(error)).toBe(
      'Món này đã có người đặt nên chỉ tắt được, không bỏ khỏi menu.',
    );
  });

  test('explains a quota lower than the portions already taken', () => {
    const error = {
      code: '23514',
      message:
        'new row for relation "daily_menu_items" violates check constraint "daily_menu_items_check"',
    };

    expect(describeError(error)).toBe('Số suất không được ít hơn số suất đã có người giữ.');
  });

  test('explains a menu that already exists for that day', () => {
    const error = {
      code: '23505',
      message: 'duplicate key value violates unique constraint "daily_menus_menu_date_key"',
    };

    expect(describeError(error)).toBe('Ngày này đã có menu rồi, bạn tải lại trang nhé.');
  });

  test('explains editing a menu that is closed or in the past, raised by the database', () => {
    const error = { code: 'P0001', message: 'MENU_READ_ONLY' };

    expect(describeError(error)).toBe(
      'Menu này đã chốt hoặc đã qua ngày nên không sửa được nữa. Bạn tải lại trang nhé.',
    );
  });

  test('explains deleting a menu that is no longer a draft', () => {
    const error = { code: 'P0001', message: 'MENU_NOT_DRAFT' };

    expect(describeError(error)).toBe('Menu này đã publish rồi.');
  });

  test('does not trust an unknown message raised by the database', () => {
    const error = { code: 'P0001', message: 'something else' };

    expect(describeError(error)).toBe('Có lỗi xảy ra, bạn thử lại sau ít phút nhé.');
  });

  test('explains a setting outside the limits the database allows', () => {
    const error = {
      code: '23514',
      message:
        'new row for relation "settings" violates check constraint "settings_payment_window_check"',
    };

    expect(describeError(error)).toBe(
      'Có giá trị nằm ngoài giới hạn cho phép, bạn xem lại các ô rồi lưu lại nhé.',
    );
  });

  test('explains a refund account the database refused', () => {
    const error = {
      code: '23514',
      message:
        'new row for relation "profiles" violates check constraint "profiles_refund_account_complete"',
    };

    expect(describeError(error)).toBe(
      'Tài khoản nhận hoàn chưa hợp lệ, bạn xem lại ngân hàng, số tài khoản và tên chủ tài khoản nhé.',
    );
  });

  test('explains a write that matched nothing', () => {
    expect(describeError(new ApiError('NOT_FOUND'))).toBe(
      'Không còn thấy dữ liệu này nữa, có thể vừa bị đổi ở nơi khác. Bạn tải lại trang nhé.',
    );
  });

  test('treats a fetch failure as a network problem', () => {
    expect(describeError(new TypeError('Failed to fetch'))).toBe('Mất kết nối mạng');
  });

  test('falls back to a generic message', () => {
    expect(describeError(new Error('boom'))).toBe('Có lỗi xảy ra, bạn thử lại sau ít phút nhé.');
    expect(describeError(null)).toBe('Có lỗi xảy ra, bạn thử lại sau ít phút nhé.');
  });
});
