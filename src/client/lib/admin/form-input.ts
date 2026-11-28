import type { z } from 'zod';
import { formatThousands } from '@shared/money';
import type { DishFormInput } from '@shared/admin-schemas';
import type { AdminDish } from './menu-data';

// Đọc chữ trong ô nhập của các trang admin (thuần, không đụng React).

export type FieldParseResult<T> = { ok: true; value: T } | { ok: false; message: string };

const FALLBACK_MESSAGE = 'Giá trị chưa hợp lệ';
const INTEGER_TEXT = /^\d+$/;
const NOT_A_NUMBER_MESSAGE = 'Nhập một số nguyên, VD 15';

/** Kiểm tra chữ của một ô bằng schema zod; lỗi thì trả câu báo lỗi đầu tiên. */
export function parseFieldInput<T>(
  schema: z.ZodType<T, string>,
  text: string,
): FieldParseResult<T> {
  const result = schema.safeParse(text);
  if (result.success) return { ok: true, value: result.data };
  return { ok: false, message: result.error.issues[0]?.message ?? FALLBACK_MESSAGE };
}

/**
 * Ô số nguyên của trang Cài đặt ("15" → 15). Chữ khác (trống, "15.5", "abc") thành NaN để schema
 * báo lỗi kiểu dữ liệu; fieldErrorText đổi lỗi đó ra câu tiếng Việt.
 */
export function parseIntegerInput(text: string): number {
  const trimmed = text.trim();
  return INTEGER_TEXT.test(trimmed) ? Number(trimmed) : Number.NaN;
}

interface FieldErrorLike {
  type?: string | number;
  message?: string;
}

/**
 * Câu báo lỗi dưới một ô của form. Lỗi sai kiểu (ô số bị bỏ trống hoặc gõ chữ) của zod là tiếng
 * Anh, nên thay bằng câu tiếng Việt; các lỗi khác đã có câu tiếng Việt trong schema.
 */
export function fieldErrorText(error: FieldErrorLike | undefined): string | undefined {
  if (!error) return undefined;
  if (error.type === 'invalid_type') return NOT_A_NUMBER_MESSAGE;
  return error.message || FALLBACK_MESSAGE;
}

/** Giá trị ban đầu của hộp thoại món: trống khi thêm món mới, điền sẵn khi sửa. */
export function dishFormDefaults(dish: AdminDish | null): DishFormInput {
  if (!dish) return { name: '', defaultPrice: '', tag: '' };
  return { name: dish.name, defaultPrice: formatThousands(dish.defaultPrice), tag: dish.tag ?? '' };
}
