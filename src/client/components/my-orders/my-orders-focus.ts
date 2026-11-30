// Chỗ đặt focus khi một hộp thoại đóng mà nút đã mở nó biến mất (hủy xong thì nút "Hủy đơn" mất,
// lưu tài khoản xong thì băng "Lưu ngay" mất). Các tiêu đề này có tabIndex={-1}.

export const MY_ORDERS_TITLE_ID = 'my-orders-title';
export const REFUND_PANEL_TITLE_ID = 'refund-account-title';
/** Neo của thẻ "Tài khoản nhận hoàn": `/my-orders#tai-khoan-nhan-hoan` (menu tài khoản trỏ tới). */
export const REFUND_ACCOUNT_ANCHOR = 'tai-khoan-nhan-hoan';

/** Mã đơn trên thẻ đơn (thẻ <h3>). */
export function orderTitleId(orderId: string): string {
  return `order-${orderId}-title`;
}

/** Phần tử đầu tiên còn nằm trên trang: nút đã mở hộp, rồi tới các id dự phòng theo thứ tự. */
export function firstConnected(
  trigger: HTMLElement | null,
  fallbackIds: readonly string[],
): HTMLElement | null {
  if (trigger?.isConnected) return trigger;
  for (const id of fallbackIds) {
    const element = document.getElementById(id);
    if (element) return element;
  }
  return null;
}
