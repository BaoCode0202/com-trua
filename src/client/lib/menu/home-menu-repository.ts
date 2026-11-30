import { intervalToMinutes, vnDateOf } from '@shared/time';
import { supabase } from '@client/lib/supabase';
import {
  pickHomeMenu,
  type PublicMenu,
  type PublicMenuItem,
  type PublicSettings,
} from './home-menu';

// Đọc dữ liệu trang "Mâm hôm nay" thẳng từ Supabase (PLAN mục 10: đọc không qua Worker).
// Khách chưa đăng nhập cũng đọc được: chỉ menu đã publish từ hôm nay trở đi và các cột Cài đặt
// công khai (migration 004, 005).

export interface HomeMenuData {
  settings: PublicSettings;
  menu: PublicMenu | null;
  items: PublicMenuItem[];
}

const CLOCK_PREFIX = /^(\d{2}:\d{2})/;
const DEFAULT_PAYMENT_WINDOW_MINUTES = 15;

/** "12:00:00" (kiểu time của Postgres) → "12:00". */
function toClock(time: string | null): string | null {
  return time ? (CLOCK_PREFIX.exec(time)?.[1] ?? null) : null;
}

async function fetchPublicSettings(): Promise<PublicSettings> {
  const { data, error } = await supabase
    .from('settings')
    .select(
      'is_open, max_qty_per_order, max_orders_per_day, service_fee, delivery_time, payment_window',
    )
    .single();
  if (error) throw error;
  const paymentWindowMinutes = intervalToMinutes(data.payment_window);
  return {
    isOpen: data.is_open,
    maxQtyPerOrder: data.max_qty_per_order,
    maxOrdersPerDay: data.max_orders_per_day,
    serviceFee: data.service_fee,
    deliveryTime: toClock(data.delivery_time),
    // Dạng lạ không đọc được thì dùng mặc định 15 phút, chỉ để hiển thị dòng nhắc.
    paymentWindowMinutes: Number.isFinite(paymentWindowMinutes)
      ? paymentWindowMinutes
      : DEFAULT_PAYMENT_WINDOW_MINUTES,
  };
}

async function fetchCandidateMenus(now: Date): Promise<PublicMenu[]> {
  // Admin đọc được cả menu nháp và ngày cũ nên lọc rõ ở đây, không chỉ dựa vào RLS.
  const { data, error } = await supabase
    .from('daily_menus')
    .select('id, menu_date, status, closes_at')
    .in('status', ['published', 'closed'])
    .gte('menu_date', vnDateOf(now))
    .order('closes_at');
  if (error) throw error;
  return data.flatMap((row) =>
    row.status === 'draft'
      ? []
      : [{ id: row.id, menuDate: row.menu_date, status: row.status, closesAt: row.closes_at }],
  );
}

async function fetchMenuItems(menuId: number): Promise<PublicMenuItem[]> {
  const { data, error } = await supabase
    .from('daily_menu_items')
    .select('id, price, quota, taken, is_available, sort, dishes(name, tag)')
    .eq('menu_id', menuId)
    // Món thêm vào thực đơn chỉ để admin đổi món (migration 016): không bán nên không hiện.
    .eq('added_by_swap', false)
    .order('sort')
    .order('id');
  if (error) throw error;
  return data.flatMap((row) =>
    row.dishes
      ? [
          {
            id: row.id,
            name: row.dishes.name,
            tag: row.dishes.tag,
            price: row.price,
            quota: row.quota,
            taken: row.taken,
            isAvailable: row.is_available,
          },
        ]
      : [],
  );
}

export async function fetchHomeMenu(now: Date = new Date()): Promise<HomeMenuData> {
  const [settings, menus] = await Promise.all([fetchPublicSettings(), fetchCandidateMenus(now)]);
  const menu = pickHomeMenu(menus, now);
  const items = menu ? await fetchMenuItems(menu.id) : [];
  return { settings, menu, items };
}
