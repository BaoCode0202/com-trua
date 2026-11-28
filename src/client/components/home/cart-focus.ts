// Nơi nhận focus khi đóng hộp thoại sau lúc đặt cơm. Nút "Đặt cơm thôi!" bị khoá trong lúc gửi nên
// mất focus trước khi hộp mở; trả focus về "Mâm của bạn" để người dùng bàn phím xem lại mâm.

export const CART_TITLE_ID = 'cart-title';
export const CART_BAR_BUTTON_ID = 'cart-bar-open';

/** Tiêu đề "Mâm của bạn" (desktop) hoặc nút mở mâm ở thanh dưới (mobile). */
export function cartFocusTarget(): HTMLElement | null {
  return document.getElementById(CART_TITLE_ID) ?? document.getElementById(CART_BAR_BUTTON_ID);
}
