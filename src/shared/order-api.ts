import { z } from './zod';
import type { Enums } from './db.types';
import { MAX_NOTE_LENGTH, MAX_ORDER_LINES, MAX_QTY_PER_LINE } from './order-limits';

// API đặt và hủy đơn (PLAN mục 10). Giới hạn thật (số suất mỗi đơn, số đơn mỗi ngày, còn suất...)
// do hàm create_order trong database quyết; schema ở đây chỉ chặn dữ liệu rác trước khi gọi DB.
// File này dựng schema zod: trang chủ chỉ import kiểu (`import type`), không import giá trị.

export const orderItemSchema = z.object({
  menuItemId: z.number().int().positive(),
  qty: z.number().int().min(1).max(MAX_QTY_PER_LINE),
});

export const createOrderBodySchema = z.object({
  menuId: z.number().int().positive(),
  items: z.array(orderItemSchema).min(1).max(MAX_ORDER_LINES),
  note: z.string().trim().max(MAX_NOTE_LENGTH).optional(),
  /** FE sinh mỗi lần mở bước đặt, giữ nguyên khi bấm lại hoặc thử lại (PLAN mục 10). */
  idempotencyKey: z.uuid(),
});

export type CreateOrderBody = z.infer<typeof createOrderBodySchema>;

export const orderIdSchema = z.uuid();

export type OrderStatus = Enums<'order_status'>;

/** Đơn trả về sau khi tạo hoặc hủy. */
export interface OrderDto {
  id: string;
  code: string;
  status: OrderStatus;
  /** Tổng tiền (đồng), gồm phí dịch vụ. */
  total: number;
  /** ISO. Hết hạn này mà chưa trả đủ thì đơn hết hạn (15 phút, hoặc tới giờ chốt). */
  paymentExpiresAt: string;
}
