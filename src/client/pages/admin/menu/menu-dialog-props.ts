import type { RefObject } from 'react';
import type { AdminMenu } from '@client/lib/admin/menu-data';

/** Props chung của các hộp xác nhận trên menu một ngày (Publish, Chốt sớm, Xoá menu nháp). */
export interface MenuDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  menu: AdminMenu;
  /** "hôm nay" hoặc "thứ Hai 30/11". */
  dayName: string;
  /** Nút đã mở hộp: huỷ thì focus về đây. */
  returnFocusRef: RefObject<HTMLElement | null>;
  /** Việc xong làm nút đó biến mất: focus về tiêu đề trang. */
  fallbackFocusRef: RefObject<HTMLElement | null>;
}
