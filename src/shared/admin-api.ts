// Kiểu dữ liệu của các API admin trên Worker (PLAN mục 10), dùng chung cho Worker và FE.

export type MenuStatus = 'draft' | 'published' | 'closed';

/** Menu một ngày, như các API `POST /api/admin/menus/:id/...` trả về trong `data`. */
export interface AdminMenuDto {
  id: number;
  /** "YYYY-MM-DD" */
  menuDate: string;
  status: MenuStatus;
  /** Giờ chốt, ISO. */
  closesAt: string;
  publishedAt: string | null;
}
