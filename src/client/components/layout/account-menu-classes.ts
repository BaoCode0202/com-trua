// Class của ô tài khoản ở header, dùng chung cho nút chờ (tải ngay với trang) và nút thật của Base UI
// Menu (tải riêng): hai nút trông y hệt nhau nên lúc đổi không ai thấy.

/** Mobile: vòng tròn 44px chữ viết tắt; từ `sm`: viên thuốc có tên và mũi tên xuống. */
export const ACCOUNT_TRIGGER_CLASS =
  'flex size-11 flex-none cursor-pointer items-center justify-center rounded-full border-2 border-ink bg-nui shadow-sm transition-transform duration-100 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none data-popup-open:bg-ink sm:h-[46px] sm:w-auto sm:gap-2.5 sm:bg-paper-raised sm:pr-3 sm:pl-1 sm:data-popup-open:bg-paper-deep';
