import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@client/hooks/useSession';
import {
  addMenuItem,
  archiveDish,
  createMenuDay,
  deleteDraftMenu,
  fetchArchivedDishes,
  fetchDishLibrary,
  fetchMenuDay,
  removeMenuItem,
  restoreDish,
  saveDish,
  updateMenuItem,
  type MenuItemPatch,
} from '@client/lib/admin/admin-repository';
import type { AdminDish } from '@client/lib/admin/menu-data';
import { postApi } from '@client/lib/api';
import type { AdminMenuDto } from '@shared/admin-api';
import type { DishFormValues } from '@shared/admin-schemas';

// Hook dữ liệu cho trang /admin/menu (Phase 4). Lỗi của mutation đổi ra câu tiếng Việt bằng
// describeError (src/client/lib/describe-error.ts) rồi hiện toast.

export const adminMenuKeys = {
  all: ['admin', 'menu-day'] as const,
  day: (menuDate: string) => ['admin', 'menu-day', menuDate] as const,
  /** Tiền tố chung: tải lại `dishes` thì cũng tải lại `archivedDishes`. */
  dishes: ['admin', 'dishes'] as const,
  archivedDishes: ['admin', 'dishes', 'archived'] as const,
  /** Khoá của mọi lệnh ghi món trong menu một ngày, để biết còn lệnh nào đang chạy. */
  itemWrites: (menuDate: string) => ['admin', 'menu-item-write', menuDate] as const,
};

/** Menu, món và menu gần nhất trước đó của một ngày ("YYYY-MM-DD", giờ VN). */
export function useAdminMenuDay(menuDate: string) {
  return useQuery({
    queryKey: adminMenuKeys.day(menuDate),
    queryFn: () => fetchMenuDay(menuDate),
  });
}

/** Thư viện món (chưa lưu trữ), xếp theo tên. */
export function useDishLibrary() {
  return useQuery({ queryKey: adminMenuKeys.dishes, queryFn: fetchDishLibrary });
}

/** Các món đã lưu trữ, để khôi phục. */
export function useArchivedDishes() {
  return useQuery({ queryKey: adminMenuKeys.archivedDishes, queryFn: fetchArchivedDishes });
}

/**
 * Còn lệnh ghi món nào (giá, số suất, bật/tắt, thêm, bỏ, copy) của ngày đang chạy không. Trong lúc
 * đó Publish và Chốt sớm bị khoá để không publish/chốt khi thay đổi chưa vào database.
 */
export function useIsSavingMenuItems(menuDate: string): boolean {
  return useIsMutating({ mutationKey: adminMenuKeys.itemWrites(menuDate) }) > 0;
}

export interface AddMenuItemInput {
  menuId: number;
  dish: AdminDish;
  /** Thứ tự hiển thị: dùng nextSortValue(items) để xếp cuối. */
  sort: number;
}

export interface UpdateMenuItemInput {
  itemId: number;
  patch: MenuItemPatch;
}

/** Các thao tác trên menu của một ngày. Xong việc nào thì tải lại dữ liệu ngày đó. */
export function useAdminMenuActions(menuDate: string) {
  const queryClient = useQueryClient();
  const { session } = useSession();
  const accessToken = session?.access_token;
  const refreshDay = () => queryClient.invalidateQueries({ queryKey: adminMenuKeys.day(menuDate) });

  const itemWriteKey = adminMenuKeys.itemWrites(menuDate);

  // Tạo menu (và chép món nếu có): chép lỗi không ném lỗi mà nằm trong kết quả (CreateMenuResult).
  const createMenuMutation = useMutation({
    mutationFn: (copyFromMenuId: number | null) => createMenuDay(menuDate, copyFromMenuId),
    onSettled: refreshDay,
  });
  const deleteDraft = useMutation({
    mutationFn: (menuId: number) => deleteDraftMenu(menuId),
    onSettled: refreshDay,
  });
  const addItem = useMutation({
    mutationKey: itemWriteKey,
    mutationFn: ({ menuId, dish, sort }: AddMenuItemInput) => addMenuItem(menuId, dish, sort),
    onSettled: refreshDay,
  });
  const updateItem = useMutation({
    mutationKey: itemWriteKey,
    mutationFn: ({ itemId, patch }: UpdateMenuItemInput) => updateMenuItem(itemId, patch),
    onSettled: refreshDay,
  });
  const removeItem = useMutation({
    mutationKey: itemWriteKey,
    mutationFn: (itemId: number) => removeMenuItem(itemId),
    onSettled: refreshDay,
  });
  const publish = useMutation({
    mutationFn: (menuId: number) =>
      postApi<AdminMenuDto>(`/admin/menus/${menuId}/publish`, accessToken),
    onSettled: refreshDay,
  });
  const closeEarly = useMutation({
    mutationFn: (menuId: number) =>
      postApi<AdminMenuDto>(`/admin/menus/${menuId}/close`, accessToken),
    onSettled: refreshDay,
  });

  return {
    createMenu: createMenuMutation,
    deleteDraft,
    addItem,
    updateItem,
    removeItem,
    publish,
    closeEarly,
  };
}

export interface SaveDishInput {
  /** null = món mới. */
  id: number | null;
  values: DishFormValues;
}

/**
 * Thêm, sửa, lưu trữ, khôi phục món trong thư viện. Tên món có thể đổi nên tải lại cả các menu
 * đang xem; `dishes` là tiền tố nên danh sách món đã lưu trữ cũng được tải lại.
 */
export function useDishActions() {
  const queryClient = useQueryClient();
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: adminMenuKeys.dishes });
    await queryClient.invalidateQueries({ queryKey: adminMenuKeys.all });
  };

  const saveDishMutation = useMutation({
    mutationFn: ({ id, values }: SaveDishInput) => saveDish(id, values),
    onSettled: refresh,
  });
  const archiveDishMutation = useMutation({
    mutationFn: (dishId: number) => archiveDish(dishId),
    onSettled: refresh,
  });
  const restoreDishMutation = useMutation({
    mutationFn: (dishId: number) => restoreDish(dishId),
    onSettled: refresh,
  });

  return {
    saveDish: saveDishMutation,
    archiveDish: archiveDishMutation,
    restoreDish: restoreDishMutation,
  };
}
