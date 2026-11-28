import { useMutation, useQueryClient } from '@tanstack/react-query';
import { copyMenuItems } from '@client/lib/admin/admin-repository';
import { adminMenuKeys } from './useAdminMenu';

export interface CopyMenuItemsInput {
  fromMenuId: number;
  toMenuId: number;
}

/**
 * "Copy menu hôm trước" vào menu đã tạo nhưng chưa có món (cũng là cách sửa khi tạo menu xong mà
 * chép món lỗi). Xong thì tải lại dữ liệu ngày đó.
 */
export function useCopyMenuItems(menuDate: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: adminMenuKeys.itemWrites(menuDate),
    // Trả về số món đã chép (0 khi menu cũ không còn món nào chép được).
    mutationFn: ({ fromMenuId, toMenuId }: CopyMenuItemsInput) =>
      copyMenuItems(fromMenuId, toMenuId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminMenuKeys.day(menuDate) }),
  });
}
