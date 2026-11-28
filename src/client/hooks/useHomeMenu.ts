import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { fetchHomeMenu, type HomeMenuData } from '@client/lib/menu/home-menu-repository';

/** Tải lại menu định kỳ để số suất còn lại và trạng thái mâm không cũ quá lâu. */
const REFETCH_INTERVAL_MS = 30 * 1000;
const STALE_MS = 10 * 1000;

export const homeMenuKeys = {
  all: ['home-menu'] as const,
};

/**
 * Dữ liệu trang "Mâm hôm nay": Cài đặt công khai, menu đang hiện và các món. Tự tải lại mỗi 30 giây
 * và khi quay lại tab. Trạng thái mâm (đang mở, đã chốt...) tính lúc vẽ bằng `homePhase` với giờ
 * hiện tại, để tới giờ chốt là đổi ngay không cần đợi lần tải sau.
 */
export function useHomeMenu(): UseQueryResult<HomeMenuData> {
  return useQuery({
    queryKey: homeMenuKeys.all,
    queryFn: () => fetchHomeMenu(),
    refetchInterval: REFETCH_INTERVAL_MS,
    refetchOnWindowFocus: true,
    staleTime: STALE_MS,
  });
}
