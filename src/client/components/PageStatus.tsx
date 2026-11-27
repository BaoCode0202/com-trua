import type { ReactNode } from 'react';

interface PageStatusProps {
  message: string;
  /** Hành động phụ hiện dưới dòng trạng thái (VD nút "Tải lại" khi chờ quá lâu). */
  children?: ReactNode;
}

// Trạng thái chờ toàn trang (đang kiểm tra phiên đăng nhập, đang đọc quyền...).
// Màn chờ đúng design (PLAN mục 15.10) làm ở Phase 3.
export function PageStatus({ message, children }: PageStatusProps) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="text-center">
        <p role="status">{message}</p>
        {children}
      </div>
    </main>
  );
}
