import { parseRpcError } from '@shared/errors';
import { BusinessError } from './errors';

/**
 * Lỗi của một hàm trong database: lỗi nghiệp vụ (mã đã biết, VD SOLD_OUT:12, NOT_CANCELLABLE) thành
 * BusinessError để trả nguyên mã cho FE; còn lại là lỗi hệ thống (handleError trả 500, ghi log).
 */
export function throwRpcFailure(fn: string, error: { message: string }): never {
  const parsed = parseRpcError(error.message);
  if (parsed) {
    const details = parsed.menuItemId === undefined ? undefined : { menuItemId: parsed.menuItemId };
    throw new BusinessError(parsed.code, details);
  }
  throw new Error(`Gọi ${fn} không được: ${error.message}`);
}
