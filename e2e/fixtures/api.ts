import { minutesAfter } from './constants';
import { orderLineFor, profileOf, type FakeDb, type OrderRow } from './db';

// Worker giả (`/api/*`): chỉ những API mà các kịch bản E2E gọi, cùng mã lỗi như Worker thật.

export interface ApiRequest {
  method: string;
  path: string;
  body: unknown;
  /** Người gọi, lấy từ token (null khi chưa đăng nhập). */
  userId: string | null;
  now: Date;
}

export interface ApiResponse {
  status: number;
  body: unknown;
}

interface CreateOrderBody {
  menuId: number;
  items: { menuItemId: number; qty: number }[];
  note?: string;
}

const PAYMENT_WINDOW_MINUTES = 15;

const ok = (data: unknown, status = 200): ApiResponse => ({ status, body: { data } });
const fail = (code: string, status = 409): ApiResponse => ({ status, body: { error: { code } } });

function orderDto(order: OrderRow) {
  return {
    id: order.id,
    code: order.code,
    status: order.status,
    total: order.total,
    paymentExpiresAt: order.payment_expires_at,
  };
}

function menuDto(db: FakeDb, menuId: number) {
  const menu = db.menus.find((candidate) => candidate.id === menuId);
  if (!menu) return null;
  return {
    id: menu.id,
    menuDate: menu.menu_date,
    status: menu.status,
    closesAt: menu.closes_at,
    publishedAt: menu.published_at,
  };
}

function createOrder(db: FakeDb, request: ApiRequest): ApiResponse {
  if (!request.userId) return fail('UNAUTHORIZED', 401);
  const body = request.body as CreateOrderBody;
  const hasPending = db.orders.some(
    (order) => order.user_id === request.userId && order.status === 'pending_payment',
  );
  if (hasPending) return fail('HAS_PENDING_ORDER');
  const menu = db.menus.find((candidate) => candidate.id === body.menuId);
  if (!menu || menu.status !== 'published') return fail('MENU_NOT_OPEN');
  const lines = body.items.map((item) => orderLineFor(db, item.menuItemId, item.qty));
  const subtotal = lines.reduce((sum, line) => sum + line.qty * line.unit_price, 0);
  const sequence = db.orders.length + 1;
  const deadline = minutesAfter(request.now, PAYMENT_WINDOW_MINUTES);
  const order: OrderRow = {
    id: `9b0c${String(sequence).padStart(4, '0')}-1111-4222-8333-444455556666`,
    code: `CME2E${String(sequence).padStart(3, '0')}`,
    user_id: request.userId,
    menu_id: menu.id,
    status: 'pending_payment',
    total: subtotal + db.settings.service_fee,
    service_fee: db.settings.service_fee,
    paid_amount: 0,
    note: body.note ?? null,
    payment_expires_at: deadline < menu.closes_at ? deadline : menu.closes_at,
    created_at: request.now.toISOString(),
    lines,
    sepay_ids: [],
    items_changed_at: null,
  };
  db.orders.push(order);
  return ok(orderDto(order), 201);
}

/** Người đặt tự hủy (cancel_order, migration 006): cần tài khoản nhận hoàn khi còn tiền phải hoàn. */
function cancelOwnOrder(db: FakeDb, request: ApiRequest, orderId: string): ApiResponse {
  const order = db.orders.find((o) => o.id === orderId && o.user_id === request.userId);
  if (!order || !['pending_payment', 'paid'].includes(order.status)) return fail('NOT_CANCELLABLE');
  const refundable = Math.max(Math.min(order.paid_amount, order.total) - order.service_fee, 0);
  const owner = profileOf(db, order.user_id);
  if (refundable > 0 && !owner?.refund_account_no) return fail('NEED_REFUND_ACCOUNT');
  order.status = 'cancelled';
  if (refundable > 0 && owner) {
    db.refunds.push({
      id: db.refunds.length + 100,
      order_id: order.id,
      user_id: order.user_id,
      amount: refundable,
      reason: 'user_cancel',
      note: null,
      status: 'pending',
      created_at: request.now.toISOString(),
      bank_transaction_id: null,
      to_bank_code: owner.refund_bank_code,
      to_account_no: owner.refund_account_no,
      to_account_name: owner.refund_account_name,
    });
  }
  return ok(orderDto(order));
}

function adminMenu(db: FakeDb, request: ApiRequest, menuId: number, action: string): ApiResponse {
  const menu = db.menus.find((candidate) => candidate.id === menuId);
  if (!menu) return fail('NOT_FOUND', 404);
  const now = request.now.toISOString();
  if (action === 'publish') Object.assign(menu, { status: 'published', published_at: now });
  if (action === 'close') Object.assign(menu, { status: 'closed', closes_at: now });
  if (action === 'delivered') menu.delivered_at = now;
  return ok(menuDto(db, menuId));
}

/** Ghi nhận và bỏ qua giao dịch nghi trùng đều bắt buộc có lý do (Worker trả 400 khi thiếu). */
function resolveSuspect(db: FakeDb, sepayId: number, action: string, body: unknown): ApiResponse {
  const note = (body as { note?: unknown } | null)?.note;
  if (typeof note !== 'string' || note.trim() === '') return fail('NOTE_REQUIRED', 400);
  const suspect = db.suspects.find((candidate) => candidate.sepay_id === sepayId);
  if (!suspect) return fail('SUSPECT_NOT_FOUND', 404);
  if (suspect.resolution) return fail('SUSPECT_RESOLVED');
  suspect.resolution = action === 'accept' ? 'accepted' : 'dismissed';
  suspect.resolution_note = note.trim();
  return ok(action === 'accept' ? { result: 'no_order' } : { sepayId, resolution: 'dismissed' });
}

interface SwapBody {
  orderItemId: number;
  qty: number;
  toMenuItemId?: number;
  toDishId?: number;
  note?: string;
}

/** Món thay trong thực đơn của đơn; món trong danh mục chưa có thì thêm ẩn (is_available = false). */
function swapTarget(db: FakeDb, menuId: number, body: SwapBody) {
  if (body.toMenuItemId !== undefined) {
    return db.menuItems.find((i) => i.id === body.toMenuItemId && i.menu_id === menuId) ?? null;
  }
  const dish = db.dishes.find((d) => d.id === body.toDishId && !d.is_archived);
  if (!dish) return null;
  const existing = db.menuItems.find((i) => i.menu_id === menuId && i.dish_id === dish.id);
  if (existing) return existing;
  const added = {
    id: Math.max(...db.menuItems.map((i) => i.id)) + 1,
    menu_id: menuId,
    dish_id: dish.id,
    price: dish.default_price,
    quota: null,
    taken: 0,
    is_available: false,
    sort: Math.max(...db.menuItems.filter((i) => i.menu_id === menuId).map((i) => i.sort)) + 1,
    added_by_swap: true,
  };
  db.menuItems.push(added);
  return added;
}

/** Admin đổi món trên một dòng (admin_swap_order_item, migration 016): tiền đơn giữ nguyên. */
function swapOrderItem(db: FakeDb, request: ApiRequest, orderId: string): ApiResponse {
  const body = request.body as SwapBody;
  if ((body.toMenuItemId === undefined) === (body.toDishId === undefined)) {
    return fail('VALIDATION', 400);
  }
  const order = db.orders.find((candidate) => candidate.id === orderId);
  if (!order) return fail('ORDER_NOT_FOUND', 404);
  const line = order.lines.find((candidate) => candidate.id === body.orderItemId);
  if (!line) return fail('ORDER_ITEM_NOT_FOUND', 404);
  if (!['pending_payment', 'paid'].includes(order.status)) return fail('ORDER_NOT_SWAPPABLE');
  const menu = db.menus.find((candidate) => candidate.id === order.menu_id);
  if (menu?.delivered_at) return fail('MENU_ALREADY_DELIVERED');
  if (body.qty < 1 || body.qty > line.qty) return fail('INVALID_QTY');
  const target = swapTarget(db, order.menu_id, body);
  if (!target) return fail('SWAP_TARGET_NOT_FOUND', 404);
  if (target.id === line.menu_item_id) return fail('SWAP_SAME_DISH');

  const toName = db.dishes.find((dish) => dish.id === target.dish_id)?.name ?? '';
  const from = db.menuItems.find((item) => item.id === line.menu_item_id);
  if (from) from.taken -= body.qty;
  target.taken += body.qty;
  if (target.quota !== null && target.taken > target.quota) target.quota = target.taken;

  const original = line.swapped_from ?? line.dish_name;
  const origin = original === toName ? null : original;
  const note = body.note?.trim() || null;
  const rest = order.lines
    .map((candidate) =>
      candidate.id === line.id ? { ...candidate, qty: candidate.qty - body.qty } : candidate,
    )
    .filter((candidate) => candidate.qty > 0);
  const merge = rest.find(
    (candidate) =>
      candidate.menu_item_id === target.id &&
      candidate.unit_price === line.unit_price &&
      candidate.swapped_from === origin,
  );
  if (merge) {
    merge.qty += body.qty;
    if (origin) merge.swap_note = note ?? merge.swap_note;
    order.lines = rest;
  } else {
    const id = db.nextLineId;
    db.nextLineId += 1;
    order.lines = [
      ...rest,
      {
        id,
        menu_item_id: target.id,
        dish_name: toName,
        qty: body.qty,
        unit_price: line.unit_price,
        swapped_from: origin,
        swap_note: origin ? note : null,
      },
    ];
  }
  order.items_changed_at = request.now.toISOString();
  return ok(orderDto(order));
}

/** null: API lạ (fixture ghi lại để test báo lỗi). */
export function handleApi(db: FakeDb, request: ApiRequest): ApiResponse | null {
  if (request.method !== 'POST') return null;
  const { path } = request;
  if (path === '/api/orders') return createOrder(db, request);
  let match = /^\/api\/orders\/([^/]+)\/cancel$/.exec(path);
  if (match) return cancelOwnOrder(db, request, decodeURIComponent(match[1]));
  match = /^\/api\/admin\/orders\/([^/]+)\/swap$/.exec(path);
  if (match) return swapOrderItem(db, request, decodeURIComponent(match[1]));
  match = /^\/api\/admin\/menus\/(\d+)\/(publish|close|delivered)$/.exec(path);
  if (match) return adminMenu(db, request, Number(match[1]), match[2]);
  match = /^\/api\/admin\/suspects\/(-?\d+)\/(accept|dismiss)$/.exec(path);
  if (match) return resolveSuspect(db, Number(match[1]), match[2], request.body);
  return null;
}
