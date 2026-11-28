// Bề mặt của hộp đăng nhập (DangNhap, DangNhapMobile), dùng chung cho hộp thật và bản xem trước
// trong kitchen-sink. `@container`: nội dung bên trong co theo bề rộng của hộp.

/** Modal desktop: viền mực 3px bốn phía, bo 28, bóng đổ khối. Rộng 486px = tranh 480px + viền. */
export const LOGIN_MODAL_SURFACE_CLASS =
  '@container overflow-hidden rounded-7xl border-[3px] border-ink bg-paper-raised text-ink shadow-[9px_9px_0_rgb(0_0_0/0.45)]';

/** Sheet mobile: dính đáy, chỉ viền trên, bo hai góc trên 26. */
export const LOGIN_SHEET_SURFACE_CLASS =
  '@container overflow-hidden rounded-t-[26px] border-t-[3px] border-ink bg-paper-raised text-ink';

/**
 * Hộp thật: dưới `sm` là sheet dính đáy, từ `sm` là modal giữa màn hình. Cùng một hộp thoại, chỉ
 * đổi hình dáng bằng CSS, nên xoay máy hay kéo cửa sổ không làm mất focus. Đổi viền, bo góc hay
 * bóng ở hai hằng trên thì đổi cả ở đây.
 * Chỉ có hiệu ứng lúc mở: đóng thì biến mất ngay, vì URL đổi làm nội dung (khung lỗi) đổi theo.
 */
export const LOGIN_POPUP_CLASS =
  'fixed inset-x-0 bottom-0 z-50 max-h-dvh overflow-x-hidden overflow-y-auto rounded-t-[26px] border-t-[3px] border-ink bg-paper-raised text-ink outline-none transition-[opacity,scale,translate] duration-200 ease-out data-starting-style:opacity-0 max-sm:data-starting-style:translate-y-10 sm:@container sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-h-[calc(100dvh-2rem)] sm:w-[486px] sm:max-w-[calc(100vw-2rem)] sm:-translate-1/2 sm:rounded-7xl sm:border-[3px] sm:shadow-[9px_9px_0_rgb(0_0_0/0.45)] sm:data-starting-style:scale-95';
