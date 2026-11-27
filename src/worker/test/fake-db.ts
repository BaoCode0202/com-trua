import { vi } from 'vitest';
import type { Enums } from '@shared/db.types';
import type { AdminDb } from '../services/supabase';

export interface FakeUser {
  id: string;
  email?: string;
  email_confirmed_at?: string;
}

export interface FakeAuthFailure {
  status?: number;
  /** Mã lỗi của Supabase Auth, VD `bad_jwt`. Lỗi từ gateway (sai API key, 429) không có mã này. */
  code?: string;
  message: string;
}

export interface FakeDbOptions {
  /** Token hợp lệ → user tương ứng. Token không có trong map coi như JWT sai. */
  users?: Record<string, FakeUser>;
  /** Lỗi trả về cho mọi lời gọi getUser (Supabase sập, sai API key, token hết hạn...). */
  authFailure?: FakeAuthFailure;
  /** userId → role trong bảng profiles. Không có trong map coi như chưa có profile. */
  roles?: Record<string, Enums<'user_role'>>;
  profileFailure?: { message: string };
}

export interface RoleQuery {
  columns: string;
  filterColumn: string;
  filterValue: string;
}

// Giống phản hồi thật của Supabase khi JWT không hợp lệ.
const BAD_JWT: FakeAuthFailure = { status: 403, code: 'bad_jwt', message: 'invalid JWT' };

// Bản giả tối thiểu của Supabase client: chỉ có đúng các lời gọi mà middleware dùng.
export function createFakeDb(options: FakeDbOptions = {}) {
  const getUser = vi.fn(async (token: string) => {
    if (options.authFailure) {
      return { data: { user: null }, error: options.authFailure };
    }
    const user = options.users?.[token];
    if (!user) {
      return { data: { user: null }, error: BAD_JWT };
    }
    return { data: { user }, error: null };
  });

  const selectRole = vi.fn(async (query: RoleQuery) => {
    if (options.profileFailure) {
      return { data: null, error: options.profileFailure };
    }
    const role = options.roles?.[query.filterValue];
    return { data: role ? { role } : null, error: null };
  });

  const db = {
    auth: { getUser },
    from: (table: string) => {
      if (table !== 'profiles') throw new Error(`Bảng chưa được giả lập: ${table}`);
      return {
        select: (columns: string) => ({
          eq: (filterColumn: string, filterValue: string) => ({
            maybeSingle: () => selectRole({ columns, filterColumn, filterValue }),
          }),
        }),
      };
    },
  } as unknown as AdminDb;

  return { db, getDb: () => db, getUser, selectRole };
}
