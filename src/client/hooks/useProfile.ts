import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { supabase } from '@client/lib/supabase';
import type { Tables } from '@shared/db.types';

export type Profile = Pick<Tables<'profiles'>, 'id' | 'email' | 'full_name' | 'role'>;

const PROFILE_STALE_MS = 5 * 60 * 1000;
const PROFILE_RETRY_COUNT = 1;

async function fetchProfile(userId: string): Promise<Profile> {
  // RLS chỉ cho đọc profile của chính mình (admin đọc được tất cả).
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role')
    .eq('id', userId)
    .single();
  if (error) throw new Error(`Không đọc được hồ sơ người dùng: ${error.message}`);
  return data;
}

export function useProfile(userId: string | undefined): UseQueryResult<Profile> {
  return useQuery({
    queryKey: ['profile', userId],
    queryFn: () => {
      if (!userId) throw new Error('Chưa đăng nhập nên chưa có hồ sơ để đọc.');
      return fetchProfile(userId);
    },
    enabled: userId !== undefined,
    staleTime: PROFILE_STALE_MS,
    retry: PROFILE_RETRY_COUNT,
  });
}
