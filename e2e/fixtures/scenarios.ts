import { minutesAfter, NOW, TODAY, vnAt } from './constants';
import {
  orderLineFor,
  TODAY_MENU_ID,
  USER_ID,
  type FakeDb,
  type OrderRow,
  type SuspectRow,
} from './db';

// Dựng nhanh dữ liệu cho từng kịch bản (đơn, tiền về, giao dịch nghi trùng).

let sequence = 0;

/** Đơn của người đặt trên mâm hôm nay: mặc định 1 thịt rang + 2 gà rang gừng, đang chờ trả. */
export function seedOrder(db: FakeDb, overrides: Partial<OrderRow> = {}): OrderRow {
  sequence += 1;
  const lines = overrides.lines ?? [orderLineFor(db, 2001, 1), orderLineFor(db, 2003, 2)];
  const total = lines.reduce((sum, line) => sum + line.qty * line.unit_price, 0);
  const order: OrderRow = {
    id: `5eed${String(sequence).padStart(4, '0')}-1111-4222-8333-444455556666`,
    code: `CMS${String(sequence).padStart(5, '0')}`,
    user_id: USER_ID,
    menu_id: TODAY_MENU_ID,
    status: 'pending_payment',
    total,
    service_fee: 0,
    paid_amount: 0,
    note: null,
    payment_expires_at: minutesAfter(NOW, 15),
    created_at: NOW.toISOString(),
    sepay_ids: [],
    items_changed_at: null,
    ...overrides,
    lines,
  };
  db.orders.push(order);
  return order;
}

/** Tiền về cho đơn (như webhook SePay): đủ thì chuyển sang "Đã thanh toán". */
export function receivePayment(db: FakeDb, orderId: string, amount: number, sepayId: number): void {
  const order = db.orders.find((candidate) => candidate.id === orderId);
  if (!order) throw new Error(`Không có đơn ${orderId}`);
  order.paid_amount += amount;
  order.sepay_ids.push(sepayId);
  if (order.paid_amount >= order.total) order.status = 'paid';
  db.bankTransactions.push({
    sepay_id: sepayId,
    amount,
    content: `${order.code} com trua`,
    code: order.code,
    transaction_date: NOW.toISOString(),
    reference_code: `FT${sepayId}`,
    match_status: 'matched',
    order_id: order.id,
    created_at: NOW.toISOString(),
  });
}

/** Một giao dịch nghi trùng: cùng số tiền và mã tham chiếu với một giao dịch đã ghi. */
export function seedSuspect(db: FakeDb, recordedSepayId: number, sepayId: number): SuspectRow {
  const recorded = db.bankTransactions.find((tx) => tx.sepay_id === recordedSepayId);
  if (!recorded) throw new Error(`Không có giao dịch ${recordedSepayId}`);
  const suspect: SuspectRow = {
    sepay_id: sepayId,
    source: 'reconcile',
    created_at: vnAt(TODAY, '09:05'),
    raw: {
      transferAmount: String(recorded.amount),
      content: recorded.content,
      code: recorded.code,
      transactionDate: `${TODAY} 08:36:00`,
      referenceCode: recorded.reference_code,
    },
    match_sepay_id: recordedSepayId,
    resolution: null,
    resolution_note: null,
  };
  db.suspects.push(suspect);
  return suspect;
}
