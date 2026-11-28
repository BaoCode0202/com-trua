// Class dùng chung của các trang admin (mockup AdminMenu, AdminCaiDat).

/** Thẻ giấy nổi viền mực 2px, bo 18, bóng khối 4px. */
export const ADMIN_CARD_CLASS =
  'relative min-w-0 overflow-hidden rounded-3xl border-2 border-ink bg-paper-raised shadow-lg';

/** Dải tiêu đề của thẻ: chữ đậm, gạch chân mực. */
export const ADMIN_CARD_HEADER_CLASS =
  'flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink px-[18px] py-3.5';

/** Tiêu đề <h2> của thẻ. */
export const ADMIN_CARD_TITLE_CLASS = 'm-0 font-display text-xl leading-tight font-extrabold';

/** Nội dung chính của trang admin, dưới dải đầu trang. */
export const ADMIN_MAIN_CLASS = 'px-4 pt-6 pb-10 sm:px-7';

/** Câu ghi chú nhỏ dưới thẻ hoặc dưới nhóm ô nhập. */
export const ADMIN_NOTE_CLASS = 'm-0 text-[13px] text-ink-muted';
