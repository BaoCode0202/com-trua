import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchMonthlyIncomingCount,
  fetchSettings,
  saveSettings,
} from '@client/lib/admin/admin-repository';
import type { SettingsRow } from '@shared/admin-schemas';

// Hook dữ liệu cho trang /admin/settings (Phase 4, PLAN mục 15.8).

/** Hạn mức giao dịch tiền vào mỗi tháng của gói SePay Free (PLAN mục 19). Đổi gói thì sửa ở đây. */
export const SEPAY_FREE_MONTHLY_QUOTA = 50;

export const adminSettingsKeys = {
  settings: ['admin', 'settings'] as const,
  monthlyIncoming: ['admin', 'monthly-incoming'] as const,
};

/** Một dòng `settings` (dạng cột database); đổi sang form bằng settingsRowToForm. */
export function useAdminSettings() {
  return useQuery({ queryKey: adminSettingsKeys.settings, queryFn: fetchSettings });
}

/** Lưu cài đặt; nhận dòng đã đổi từ form bằng settingsFormToRow. */
export function useSaveSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (row: SettingsRow) => saveSettings(row),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminSettingsKeys.settings }),
  });
}

/** Số giao dịch tiền vào từ đầu tháng (giờ VN). */
export function useMonthlyIncomingCount() {
  return useQuery({
    queryKey: adminSettingsKeys.monthlyIncoming,
    queryFn: () => fetchMonthlyIncomingCount(new Date()),
  });
}
