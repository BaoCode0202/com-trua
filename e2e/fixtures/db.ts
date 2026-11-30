import { TODAY, vnAt } from './constants';

// Database giả trong bộ nhớ, đủ bảng và cột mà app đọc qua PostgREST. Mỗi test một bản mới
// (fixture `backend`), test tự thêm đơn, dòng hoàn, giao dịch theo kịch bản.

export type OrderStatus = 'pending_payment' | 'paid' | 'cancelled' | 'expired';
export type MenuStatus = 'draft' | 'published' | 'closed';

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: 'user' | 'admin';
  refund_bank_code: string | null;
  refund_account_no: string | null;
  refund_account_name: string | null;
}

export interface SettingsRow {
  is_open: boolean;
  cutoff_time: string;
  payment_window: string;
  max_qty_per_order: number;
  max_orders_per_day: number;
  delivery_place: string;
  delivery_time: string;
  bank_code: string;
  bank_account_no: string;
  bank_account_name: string;
  service_fee: number;
}

export interface DishRow {
  id: number;
  name: string;
  default_price: number;
  tag: string | null;
  is_archived: boolean;
}

export interface MenuRow {
  id: number;
  menu_date: string;
  status: MenuStatus;
  closes_at: string;
  published_at: string | null;
  delivered_at: string | null;
}

export interface MenuItemRow {
  id: number;
  menu_id: number;
  dish_id: number;
  price: number;
  quota: number | null;
  taken: number;
  is_available: boolean;
  sort: number;
  /** Món thêm vào thực đơn chỉ để đổi món (migration 016); không có = false. */
  added_by_swap?: boolean;
}

/** Một dòng order_items (từ migration 016 có id riêng và thông tin đổi món). */
export interface OrderLineRow {
  id: number;
  menu_item_id: number;
  dish_name: string;
  qty: number;
  unit_price: number;
  swapped_from: string | null;
  swap_note: string | null;
}

export interface OrderRow {
  id: string;
  code: string;
  user_id: string;
  menu_id: number;
  status: OrderStatus;
  total: number;
  service_fee: number;
  paid_amount: number;
  note: string | null;
  payment_expires_at: string;
  created_at: string;
  lines: OrderLineRow[];
  /** Giao dịch đã trả cho đơn (id SePay; âm là giả lập). */
  sepay_ids: number[];
  /** Lần cuối admin đổi món (Realtime báo người đặt qua cột này). */
  items_changed_at: string | null;
}

export interface RefundRow {
  id: number;
  order_id: string | null;
  user_id: string | null;
  amount: number;
  reason: string;
  note: string | null;
  status: 'pending' | 'done';
  created_at: string;
  bank_transaction_id: number | null;
  to_bank_code: string | null;
  to_account_no: string | null;
  to_account_name: string | null;
}

export interface BankTransactionRow {
  sepay_id: number;
  amount: number;
  content: string | null;
  code: string | null;
  transaction_date: string | null;
  reference_code: string | null;
  match_status: 'matched' | 'no_order' | 'ignored';
  order_id: string | null;
  created_at: string;
}

export interface SuspectRow {
  sepay_id: number;
  source: 'webhook' | 'reconcile';
  created_at: string;
  /** Payload SePay gốc (chuỗi, như cột jsonb `raw`). */
  raw: {
    transferAmount: string;
    content: string | null;
    code: string | null;
    transactionDate: string | null;
    referenceCode: string | null;
  };
  /** Giao dịch đã ghi mà nó giống (null khi đã bị xoá). */
  match_sepay_id: number | null;
  resolution: 'accepted' | 'dismissed' | null;
  /** Lý do admin ghi khi ghi nhận hoặc bỏ qua (bắt buộc với cả hai). */
  resolution_note: string | null;
}

export interface FakeDb {
  profiles: ProfileRow[];
  settings: SettingsRow;
  dishes: DishRow[];
  menus: MenuRow[];
  menuItems: MenuItemRow[];
  orders: OrderRow[];
  refunds: RefundRow[];
  bankTransactions: BankTransactionRow[];
  suspects: SuspectRow[];
  /** id kế tiếp cho order_items (cột identity). */
  nextLineId: number;
}

export const USER_ID = '11111111-2222-3333-4444-555555555555';
export const ADMIN_ID = 'aaaaaaaa-2222-3333-4444-555555555555';
export const TODAY_MENU_ID = 20;

const DISHES: readonly [string, number, string | null][] = [
  ['Thịt rang cháy cạnh', 40000, null],
  ['Cá kho riềng', 45000, null],
  ['Gà rang gừng', 42000, null],
  ['Đậu phụ sốt cà chua', 32000, null],
  ['Cơm cháy sốt tim cật', 50000, 'Đặc sản Ninh Bình'],
  ['Nem rán', 40000, null],
];

function profile(id: string, name: string, email: string, role: ProfileRow['role']): ProfileRow {
  return {
    id,
    email,
    full_name: name,
    role,
    refund_bank_code: null,
    refund_account_no: null,
    refund_account_name: null,
  };
}

/** Dữ liệu mặc định: mâm hôm nay đã publish (chốt 10:00), mâm thứ Sáu 27/11 đã chốt. */
export function createDb(): FakeDb {
  const dishes = DISHES.map(([name, price, tag], index) => ({
    id: index + 1,
    name,
    default_price: price,
    tag,
    is_archived: false,
  }));
  const menuItems = dishes.map((dish, index) => ({
    id: 2001 + index,
    menu_id: TODAY_MENU_ID,
    dish_id: dish.id,
    price: dish.default_price,
    quota: null,
    taken: 0,
    is_available: true,
    sort: index + 1,
  }));
  return {
    profiles: [
      profile(USER_ID, 'Trung Nguyễn', 'trung@ticketbox.vn', 'user'),
      profile(ADMIN_ID, 'Bảo Phạm', 'bao@ticketbox.vn', 'admin'),
    ],
    settings: {
      is_open: true,
      cutoff_time: '10:00:00',
      payment_window: '00:15:00',
      max_qty_per_order: 10,
      max_orders_per_day: 5,
      delivery_place: 'Tầng 5, toà nhà văn phòng',
      delivery_time: '11:45:00',
      bank_code: '970422',
      bank_account_no: '0123456789',
      bank_account_name: 'NGUYEN VAN A',
      service_fee: 0,
    },
    dishes,
    menus: [
      {
        id: 10,
        menu_date: '2026-11-27',
        status: 'closed',
        closes_at: vnAt('2026-11-27', '10:00'),
        published_at: vnAt('2026-11-27', '07:30'),
        delivered_at: vnAt('2026-11-27', '11:50'),
      },
      {
        id: TODAY_MENU_ID,
        menu_date: TODAY,
        status: 'published',
        closes_at: vnAt(TODAY, '10:00'),
        published_at: vnAt(TODAY, '07:30'),
        delivered_at: null,
      },
    ],
    menuItems,
    orders: [],
    refunds: [],
    bankTransactions: [],
    suspects: [],
    nextLineId: 1,
  };
}

export function dishOf(db: FakeDb, dishId: number): DishRow {
  const dish = db.dishes.find((candidate) => candidate.id === dishId);
  if (!dish) throw new Error(`Không có món ${dishId}`);
  return dish;
}

export function profileOf(db: FakeDb, userId: string | null): ProfileRow | null {
  return db.profiles.find((candidate) => candidate.id === userId) ?? null;
}

export function orderLineFor(db: FakeDb, menuItemId: number, qty: number): OrderLineRow {
  const item = db.menuItems.find((candidate) => candidate.id === menuItemId);
  if (!item) throw new Error(`Không có món ${menuItemId} trong menu`);
  const id = db.nextLineId;
  db.nextLineId += 1;
  return {
    id,
    menu_item_id: menuItemId,
    dish_name: dishOf(db, item.dish_id).name,
    qty,
    unit_price: item.price,
    swapped_from: null,
    swap_note: null,
  };
}
