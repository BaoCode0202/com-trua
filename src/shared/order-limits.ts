// Trần cứng cho đơn hàng, dùng cả ở Worker (schema zod) lẫn trang chủ (giỏ hàng). Tách riêng khỏi
// order-api.ts để trang chủ không phải tải cả thư viện zod chỉ vì mấy hằng số này.

/** Một dòng và cả đơn; Cài đặt chỉ cho tối đa 50 suất/đơn (migration 008). */
export const MAX_QTY_PER_LINE = 50;
export const MAX_ORDER_LINES = 50;
export const MAX_NOTE_LENGTH = 200;
