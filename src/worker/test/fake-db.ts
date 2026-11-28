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
  /** Kết quả của db.rpc(name, args); trả undefined nghĩa là RPC đó chưa được giả lập. */
  rpc?: (name: string, args: Record<string, unknown>) => FakeResult | undefined;
  /** Các dòng trả về cho truy vấn món đang bán của một menu. */
  menuItems?: { price: number; dishes: { name: string } | null }[];
  menuItemsFailure?: { message: string };
  /** Số tài khoản nhận tiền trong bảng settings (webhook SePay). */
  shopAccountNo?: string;
  settingsFailure?: { message: string };
  /** Mã đơn database đã khớp cho giao dịch vừa ghi (tin Discord có tiền vào). */
  matchedOrderCode?: string | null;
}

export interface FakeResult {
  data: unknown;
  error: { message: string; code?: string } | null;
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

  const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
    const result = options.rpc?.(name, args);
    if (!result) throw new Error(`RPC chưa được giả lập: ${name}`);
    return result;
  });

  // Chuỗi truy vấn món đang bán của một menu: select().eq().eq().order().
  // Mỗi lần truy vấn ghi lại bộ lọc .eq() vào menuItemQueries để test kiểm tra.
  const menuItemQueries: Record<string, unknown>[] = [];
  const selectMenuItems = vi.fn(async () => {
    if (options.menuItemsFailure) return { data: null, error: options.menuItemsFailure };
    return { data: options.menuItems ?? [], error: null };
  });

  function menuItemsQuery() {
    const filters: Record<string, unknown> = {};
    const chain = {
      eq: (column: string, value: unknown) => {
        filters[column] = value;
        return chain;
      },
      order: () => {
        menuItemQueries.push({ ...filters });
        return selectMenuItems();
      },
    };
    return { select: () => chain };
  }

  const selectSettings = vi.fn(async () => {
    if (options.settingsFailure) return { data: null, error: options.settingsFailure };
    return { data: { bank_account_no: options.shopAccountNo ?? '' }, error: null };
  });

  const db = {
    auth: { getUser },
    rpc,
    from: (table: string) => {
      if (table === 'daily_menu_items') return menuItemsQuery();
      if (table === 'settings') return { select: () => ({ single: selectSettings }) };
      if (table === 'bank_transactions') {
        const code = options.matchedOrderCode;
        const row = code ? { orders: { code } } : null;
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }),
          }),
        };
      }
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

  return {
    db,
    getDb: () => db,
    getUser,
    selectRole,
    rpc,
    selectMenuItems,
    menuItemQueries,
    selectSettings,
  };
}
