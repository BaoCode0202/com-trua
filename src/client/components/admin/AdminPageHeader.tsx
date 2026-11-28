import type { ReactNode, Ref } from 'react';

interface AdminPageHeaderProps {
  /** Phần bên trái: tiêu đề <h1> và những gì đi cùng (chọn ngày, chip trạng thái). */
  children: ReactNode;
  /** Nút bên phải ("Publish & báo Discord", "Lưu cài đặt"). */
  actions?: ReactNode;
}

/** Dải đầu trang admin: giấy nổi, gạch chân mực (AdminMenu, AdminCaiDat). */
export function AdminPageHeader({ children, actions }: AdminPageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b-2 border-ink bg-paper-raised px-4 py-4 sm:px-7">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">{children}</div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </header>
  );
}

interface AdminPageTitleProps {
  children: ReactNode;
  /** Để chuyển focus về tiêu đề khi nút vừa bấm biến mất (VD sau khi publish). */
  ref?: Ref<HTMLHeadingElement>;
}

export function AdminPageTitle({ children, ref }: AdminPageTitleProps) {
  return (
    <h1
      ref={ref}
      tabIndex={-1}
      className="m-0 font-display text-[22px] leading-tight font-extrabold outline-none sm:text-[26px]"
    >
      {children}
    </h1>
  );
}
