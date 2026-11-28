// Class dùng chung của Dialog, AlertDialog, Sheet (mockup ThongBao). Tách riêng để trang
// kitchen-sink dựng bản xem trước tĩnh với đúng bề mặt mà hộp thoại thật đang dùng.

/** Nền mờ phía sau hộp thoại: mực 62%. */
export const OVERLAY_BACKDROP_CLASS =
  'fixed inset-0 z-50 bg-ink/62 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0';

/** Bề mặt hộp thoại: giấy nổi, viền mực 2.5px, bo 22, bóng đổ khối. */
export const DIALOG_SURFACE_CLASS =
  'flex flex-col gap-3.5 rounded-5xl border-[2.5px] border-ink bg-paper-raised p-5 text-ink shadow-2xl shadow-black/45';

/** Vị trí và chuyển động của hộp thoại ở giữa màn hình. */
export const DIALOG_POSITION_CLASS =
  'fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[380px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0';

/** Bề mặt sheet trượt từ dưới lên: bo hai góc trên, viền mực phía trên. */
export const SHEET_SURFACE_CLASS =
  'flex flex-col gap-3 rounded-t-6xl border-t-[2.5px] border-ink bg-paper-raised px-4 pt-2.5 pb-[max(18px,env(safe-area-inset-bottom))] text-ink';

/** Vị trí và chuyển động của sheet. */
export const SHEET_POSITION_CLASS =
  'fixed inset-x-0 bottom-0 z-50 max-h-[calc(100dvh-2rem)] overflow-y-auto outline-none transition-[opacity,translate] duration-200 ease-out data-ending-style:translate-y-10 data-ending-style:opacity-0 data-starting-style:translate-y-10 data-starting-style:opacity-0';

/** Tay nắm ở đầu sheet. */
export const SHEET_HANDLE_CLASS = 'mx-auto block h-[5px] w-12 flex-none rounded-full bg-line-dash';

/** Nút đóng tròn trong suốt ở góc hộp thoại. */
export const OVERLAY_CLOSE_CLASS =
  'flex size-11 flex-none cursor-pointer items-center justify-center rounded-full text-ink-muted transition-transform duration-100 hover:bg-paper-deep active:scale-90';

export const OVERLAY_TITLE_CLASS =
  'm-0 font-display text-2xl leading-[1.15] font-extrabold text-ink';

export const OVERLAY_DESCRIPTION_CLASS = 'm-0 text-[15px] text-ink-soft';
