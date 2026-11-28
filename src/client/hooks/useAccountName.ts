import { getMetadataName } from '@client/lib/person-name';
import { useProfile } from './useProfile';
import { useSession } from './useSession';

/**
 * Họ tên người đang đăng nhập: lấy từ hồ sơ, chưa có hồ sơ thì lấy tên Google trong phiên.
 * Trả về null khi chưa đăng nhập hoặc không có tên nào.
 */
export function useAccountName(): string | null {
  const { session } = useSession();
  const profile = useProfile(session?.user.id);

  if (!session) return null;
  return profile.data?.full_name ?? getMetadataName(session.user.user_metadata);
}
