import { describe, expect, test, vi } from 'vitest';
import { createCronRepository } from './cron-repository';
import type { AdminDb } from './supabase';

interface QueryResult {
  data: unknown;
  error: { message: string } | null;
}

/** Chuỗi truy vấn supabase-js giả: mọi bộ lọc trả lại chính nó, `await` ra `result`. */
function query(result: QueryResult) {
  const chain = Object.assign(Promise.resolve(result), {
    select: () => chain,
    eq: () => chain,
    in: () => chain,
    single: () => Promise.resolve(result),
  });
  return chain;
}

function fakeDb(tables: Record<string, QueryResult>, rpcResult?: QueryResult) {
  const from = vi.fn((table: string) => {
    const result = tables[table];
    if (!result) throw new Error(`Bảng chưa được giả lập: ${table}`);
    return query(result);
  });
  const rpc = vi.fn(async () => rpcResult ?? { data: null, error: { message: 'no rpc' } });
  return { db: { from, rpc } as unknown as AdminDb, from, rpc };
}

describe('createCronRepository', () => {
  test('reads paid orders with their dishes and flags simulated money', async () => {
    const { db } = fakeDb({
      orders: {
        data: [
          {
            status: 'paid',
            order_items: [
              { menu_item_id: 3, dish_name: 'Gà rang gừng', qty: 2, unit_price: 42000 },
            ],
            bank_transactions: [{ sepay_id: 92704 }, { sepay_id: -17 }],
          },
        ],
        error: null,
      },
    });

    const orders = await createCronRepository(db).paidOrdersOfMenu(5);

    expect(orders).toEqual([
      {
        status: 'paid',
        isSimulated: true,
        lines: [{ menuItemId: 3, dishName: 'Gà rang gừng', qty: 2, unitPrice: 42000 }],
      },
    ]);
  });

  test('reads Settings once per cron run and trims the account number', async () => {
    const { db, from } = fakeDb({
      settings: {
        data: { delivery_time: '12:00:00', bank_account_no: ' 0123456789 ' },
        error: null,
      },
    });
    const repo = createCronRepository(db);

    const first = await repo.readSettings();
    await repo.readSettings();

    expect(first).toEqual({ deliveryTime: '12:00:00', shopAccountNo: '0123456789' });
    expect(from).toHaveBeenCalledTimes(1);
  });

  test('does not query for empty id or code lists', async () => {
    const { db, from, rpc } = fakeDb({});
    const repo = createCronRepository(db);

    expect(await repo.existingSepayIds([])).toEqual(new Set());
    expect(await repo.existingOrderCodes([])).toEqual(new Set());
    expect(await repo.claimForeignAccountAlerts([])).toEqual([]);
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  test('returns the reconcile result with the matched order code', async () => {
    const { db, rpc } = fakeDb(
      {},
      {
        data: [{ result: 'matched', order_code: 'CMA7K2Q9' }],
        error: null,
      },
    );

    const outcome = await createCronRepository(db).reconcileTransaction({ id: 1 });

    expect(outcome).toEqual({ result: 'matched', orderCode: 'CMA7K2Q9' });
    expect(rpc).toHaveBeenCalledWith('reconcile_bank_transaction', { p: { id: 1 } });
  });

  test('names the failing database call without hiding the cause', async () => {
    const { db } = fakeDb({}, { data: null, error: { message: 'connection refused' } });

    await expect(createCronRepository(db).closeDueMenus()).rejects.toThrow(
      'Cron: close_due_menus lỗi: connection refused',
    );
  });
});
