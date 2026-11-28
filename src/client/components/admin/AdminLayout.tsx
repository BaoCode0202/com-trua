import { Outlet } from 'react-router';
import { AdminNav } from './AdminNav';

/**
 * Khung chung các trang /admin/* (mockup AdminMenu, AdminCaiDat): nền giấy, thanh điều hướng
 * bên trái (desktop) hoặc ở trên (màn hẹp), bên phải là trang đang mở.
 */
export function AdminLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-[15px] leading-[1.45] text-ink lg:flex-row">
      <AdminNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <Outlet />
      </div>
    </div>
  );
}
