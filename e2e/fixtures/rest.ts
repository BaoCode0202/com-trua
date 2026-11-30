import { dishOf, profileOf, type FakeDb, type OrderRow } from './db';

// Trả lời giả cho PostgREST (`/rest/v1/<bảng>`): mỗi truy vấn mà app gửi được nhận ra theo bảng,
// bộ lọc và chuỗi `select`, rồi dựng đúng hình dạng dữ liệu (kể cả bảng nhúng) như Supabase.

export interface RestRequest {
  method: string;
  table: string;
  params: URLSearchParams;
  /** Header Accept: `.single()` xin một object thay vì mảng. */
  wantsObject: boolean;
  body: unknown;
}

export interface RestResponse {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

type Row = Record<string, unknown>;

const valueOf = (params: URLSearchParams, key: string, op: string): string | undefined => {
  const raw = params.get(key);
  return raw?.startsWith(`${op}.`) ? raw.slice(op.length + 1) : undefined;
};
const listOf = (params: URLSearchParams, key: string): string[] =>
  (valueOf(params, key, 'in') ?? '')
    .replace(/^\(|\)$/g, '')
    .split(',')
    .filter(Boolean);
const selectOf = (params: URLSearchParams): string => params.get('select') ?? '';

function menuOf(db: FakeDb, menuId: number) {
  const menu = db.menus.find((candidate) => candidate.id === menuId);
  if (!menu) throw new Error(`Không có menu ${menuId}`);
  return menu;
}

function orderLines(order: OrderRow): Row[] {
  return order.lines.map((line) => ({ ...line }));
}

function profilesRows(db: FakeDb, params: URLSearchParams): Row[] {
  const profile = profileOf(db, valueOf(params, 'id', 'eq') ?? null);
  if (!profile) return [];
  if (selectOf(params).includes('refund_bank_code')) {
    const { refund_bank_code, refund_account_no, refund_account_name } = profile;
    return [{ refund_bank_code, refund_account_no, refund_account_name }];
  }
  const { id, email, full_name, role } = profile;
  return [{ id, email, full_name, role }];
}

function menusRows(db: FakeDb, params: URLSearchParams): Row[] {
  if (selectOf(params).includes('daily_menu_items(')) {
    // Menu gần nhất trước ngày đang xem (nút "Copy menu hôm trước").
    const before = valueOf(params, 'menu_date', 'lt') ?? '';
    const previous = db.menus
      .filter((menu) => menu.menu_date < before)
      .sort((a, b) => b.menu_date.localeCompare(a.menu_date))[0];
    if (!previous) return [];
    const items = db.menuItems
      .filter((item) => item.menu_id === previous.id)
      .map((item) => ({ dishes: { is_archived: dishOf(db, item.dish_id).is_archived } }));
    return [{ id: previous.id, menu_date: previous.menu_date, daily_menu_items: items }];
  }
  const statuses = listOf(params, 'status');
  if (statuses.length > 0) {
    const from = valueOf(params, 'menu_date', 'gte') ?? '';
    return db.menus
      .filter((menu) => statuses.includes(menu.status) && menu.menu_date >= from)
      .sort((a, b) => a.closes_at.localeCompare(b.closes_at))
      .map(({ id, menu_date, status, closes_at }) => ({ id, menu_date, status, closes_at }));
  }
  const date = valueOf(params, 'menu_date', 'eq');
  return db.menus.filter((menu) => menu.menu_date === date).map((menu) => ({ ...menu }));
}

function menuItemsRows(db: FakeDb, params: URLSearchParams): Row[] {
  const menuId = Number(valueOf(params, 'menu_id', 'eq'));
  const hideSwapOnly = valueOf(params, 'added_by_swap', 'eq') === 'false';
  return db.menuItems
    .filter((item) => item.menu_id === menuId)
    .filter((item) => !(hideSwapOnly && item.added_by_swap === true))
    .sort((a, b) => a.sort - b.sort || a.id - b.id)
    .map((item) => {
      const dish = dishOf(db, item.dish_id);
      return { ...item, dishes: { name: dish.name, tag: dish.tag, is_archived: dish.is_archived } };
    });
}

function orderView(db: FakeDb, order: OrderRow): Row {
  const menu = menuOf(db, order.menu_id);
  return {
    ...order,
    order_items: orderLines(order),
    daily_menus: {
      menu_date: menu.menu_date,
      closes_at: menu.closes_at,
      delivered_at: menu.delivered_at,
    },
    refunds: db.refunds
      .filter((refund) => refund.order_id === order.id)
      .map(({ amount, status }) => ({ amount, status, done_at: null })),
    profiles: { full_name: profileOf(db, order.user_id)?.full_name ?? order.code },
    bank_transactions: order.sepay_ids.map((sepay_id) => ({ sepay_id })),
  };
}

function ordersRows(db: FakeDb, params: URLSearchParams): Row[] {
  const code = valueOf(params, 'code', 'eq');
  if (code) {
    return db.orders
      .filter((order) => order.code === code)
      .map((order) => ({
        code: order.code,
        status: order.status,
        total: order.total,
        paid_amount: order.paid_amount,
        profiles: { full_name: profileOf(db, order.user_id)?.full_name ?? order.code },
        daily_menus: { menu_date: menuOf(db, order.menu_id).menu_date },
      }));
  }
  const userId = valueOf(params, 'user_id', 'eq');
  if (valueOf(params, 'status', 'eq') === 'pending_payment') {
    return db.orders
      .filter((order) => order.user_id === userId && order.status === 'pending_payment')
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 1)
      .map(({ id, code }) => ({ id, code }));
  }
  const menuId = valueOf(params, 'menu_id', 'eq');
  const id = valueOf(params, 'id', 'eq');
  return db.orders
    .filter(
      (order) => (userId === undefined || order.user_id === userId) && (!id || order.id === id),
    )
    .filter((order) => !menuId || order.menu_id === Number(menuId))
    .filter((order) => !menuId || ['paid', 'pending_payment'].includes(order.status))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((order) => orderView(db, order));
}

function refundsRows(db: FakeDb): Row[] {
  return db.refunds
    .filter((refund) => refund.status === 'pending')
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((refund) => {
      const order = db.orders.find((candidate) => candidate.id === refund.order_id);
      const owner = profileOf(db, refund.user_id);
      return {
        ...refund,
        orders: order
          ? {
              code: order.code,
              bank_transactions: order.sepay_ids.map((sepay_id) => ({ sepay_id })),
            }
          : null,
        profiles: owner
          ? {
              full_name: owner.full_name,
              refund_bank_code: owner.refund_bank_code,
              refund_account_no: owner.refund_account_no,
              refund_account_name: owner.refund_account_name,
            }
          : null,
      };
    });
}

function unmatchedRows(db: FakeDb): Row[] {
  return db.bankTransactions
    .filter((transaction) => transaction.match_status === 'no_order')
    .map((transaction) => ({ ...transaction }));
}

function suspectsRows(db: FakeDb): Row[] {
  return db.suspects
    .filter((suspect) => suspect.resolution === null)
    .map((suspect) => {
      const match = db.bankTransactions.find((tx) => tx.sepay_id === suspect.match_sepay_id);
      const matchOrder = db.orders.find((order) => order.id === match?.order_id);
      return {
        sepay_id: suspect.sepay_id,
        source: suspect.source,
        created_at: suspect.created_at,
        amount: suspect.raw.transferAmount,
        content: suspect.raw.content,
        code: suspect.raw.code,
        transaction_date: suspect.raw.transactionDate,
        reference_code: suspect.raw.referenceCode,
        bank_transactions: match
          ? {
              sepay_id: match.sepay_id,
              amount: match.amount,
              content: match.content,
              transaction_date: match.transaction_date,
              reference_code: match.reference_code,
              orders: matchOrder ? { code: matchOrder.code } : null,
            }
          : null,
      };
    });
}

function readRows(db: FakeDb, table: string, params: URLSearchParams): Row[] | null {
  switch (table) {
    case 'profiles':
      return profilesRows(db, params);
    case 'settings':
      return [{ ...db.settings }];
    case 'dishes': {
      const archived = valueOf(params, 'is_archived', 'eq') === 'true';
      return db.dishes
        .filter((dish) => dish.is_archived === archived)
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
        .map(({ id, name, default_price, tag }) => ({ id, name, default_price, tag }));
    }
    case 'daily_menus':
      return menusRows(db, params);
    case 'daily_menu_items':
      return menuItemsRows(db, params);
    case 'order_items': {
      const ids = listOf(params, 'menu_item_id').map(Number);
      const ordered = new Set(db.orders.flatMap((order) => order.lines.map((l) => l.menu_item_id)));
      return ids.filter((id) => ordered.has(id)).map((id) => ({ menu_item_id: id }));
    }
    case 'orders':
      return ordersRows(db, params);
    case 'refunds':
      return refundsRows(db);
    case 'bank_transactions':
      return params.has('match_status')
        ? unmatchedRows(db)
        : db.bankTransactions.map((t) => ({ ...t }));
    case 'bank_transaction_suspects':
      return suspectsRows(db);
    default:
      return null;
  }
}

function write(db: FakeDb, request: RestRequest): RestResponse | null {
  const { method, table, params } = request;
  const body = (request.body ?? {}) as Row;
  if (method === 'PATCH' && table === 'profiles') {
    const profile = profileOf(db, valueOf(params, 'id', 'eq') ?? null);
    if (!profile) return { status: 200, body: [] };
    Object.assign(profile, body);
    return { status: 200, body: [{ id: profile.id }] };
  }
  if (method === 'PATCH' && table === 'settings') {
    Object.assign(db.settings, body);
    return { status: 200, body: [{ id: true }] };
  }
  return null;
}

/** null: truy vấn lạ, chưa giả lập (fixture ghi lại và chặn request đó). */
export function handleRest(db: FakeDb, request: RestRequest): RestResponse | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') return write(db, request);
  const rows = readRows(db, request.table, request.params);
  if (rows === null) return null;
  if (request.method === 'HEAD') {
    return { status: 200, headers: { 'content-range': `*/${rows.length}` } };
  }
  if (request.wantsObject) {
    return rows.length === 1
      ? { status: 200, body: rows[0] }
      : {
          status: 406,
          body: {
            code: 'PGRST116',
            message: 'JSON object requested, multiple (or no) rows returned',
          },
        };
  }
  return { status: 200, body: rows };
}
