import type { Locator, Page } from '@playwright/test';
import { handleApi } from './fixtures/api';
import { NOW } from './fixtures/constants';
import { ADMIN_ID, orderLineFor, USER_ID, type FakeDb, type OrderRow } from './fixtures/db';
import { receivePayment, seedOrder } from './fixtures/scenarios';
import { expect, test } from './fixtures/test';

// Phase 11 "đổi món": quán báo hết món, admin đổi món trên đơn (tiền đơn giữ nguyên), người đặt
// thấy món mới kèm "đổi từ …" và lời nhắn.

const MAX_TAB_PRESSES = 30;

/** Đơn đã trả: 2 Cá kho riềng (45K) + 1 Thịt rang cháy cạnh (40K) = 130.000đ. */
function seedPaidOrder(db: FakeDb): OrderRow {
  const order = seedOrder(db, { lines: [orderLineFor(db, 2002, 2), orderLineFor(db, 2001, 1)] });
  receivePayment(db, order.id, order.total, 93001);
  return order;
}

/** Gà rang gừng còn 3 suất, Nem rán hết suất (vẫn chọn được: quán đã nhận làm). */
function limitPortions(db: FakeDb): void {
  db.menuItems = db.menuItems.map((item) => {
    if (item.id === 2003) return { ...item, quota: 10, taken: 7 };
    if (item.id === 2006) return { ...item, quota: 5, taken: 5 };
    return item;
  });
}

/** Chỉ dùng phím Tab cho tới khi `target` nhận focus. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let press = 0; press < MAX_TAB_PRESSES; press += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

async function openDeliveryTab(page: Page): Promise<void> {
  await page.goto('/admin/orders?tab=delivery');
  await expect(page.getByRole('heading', { level: 1, name: 'Đơn hàng · 30/11' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Phát cơm' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
}

/** Danh sách phát cơm đang hiện: bảng (máy tính) hoặc các thẻ (điện thoại). */
function deliveryList(page: Page): Locator {
  const name = 'Danh sách phát cơm';
  return page.getByRole('region', { name }).or(page.getByRole('list', { name }));
}

/** Chi tiết của nhãn "Đã đổi" (phần tử mà aria-describedby trỏ tới). */
async function chipDetail(page: Page, chip: Locator): Promise<Locator> {
  const id = await chip.getAttribute('aria-describedby');
  return page.locator(`[id="${id ?? ''}"]`);
}

function swapCall(backend: { requests: { method: string; url: string; body: unknown }[] }) {
  return backend.requests.filter((r) => r.method === 'POST' && /\/swap$/.test(r.url));
}

test.describe('admin đổi món', () => {
  test.use({ persona: 'admin' });

  test('đổi một phần số suất chỉ bằng bàn phím', async ({ page, backend, checkA11y }, testInfo) => {
    const order = seedPaidOrder(backend.db);
    limitPortions(backend.db);
    const fishLine = order.lines[0];
    await openDeliveryTab(page);

    const openButton = page.getByRole('button', {
      name: `Đổi món đơn ${order.code} của Trung Nguyễn`,
    });
    await openButton.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Đổi món cho Trung Nguyễn' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('radio', { name: 'Gà rang gừng' })).toHaveAccessibleDescription(
      'còn 3 suất',
    );
    await expect(dialog.getByRole('radio', { name: 'Nem rán' })).toHaveAccessibleDescription('hết');
    await expect(dialog.getByRole('radio', { name: 'Cá kho riềng', exact: true })).toHaveCount(0);
    await checkA11y(page, 'swap-dialog', '[role="dialog"]');
    await page.screenshot({ path: testInfo.outputPath('swap-dialog.png') });

    // Món cần đổi: phím mũi tên đi trong nhóm, về lại Cá kho riềng.
    const fish = dialog.getByRole('radio', { name: 'Cá kho riềng ×2' });
    await tabTo(page, fish);
    await page.keyboard.press('ArrowDown');
    await expect(dialog.getByRole('radio', { name: 'Thịt rang cháy cạnh ×1' })).toBeChecked();
    await page.keyboard.press('ArrowUp');
    await expect(fish).toBeChecked();

    // Đổi 1 trong 2 suất: tới mức tối thiểu thì focus nhảy sang nút "Thêm".
    await tabTo(page, dialog.getByRole('button', { name: 'Bớt một suất Cá kho riềng' }));
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('button', { name: 'Thêm một suất Cá kho riềng' })).toBeFocused();

    // Món thay: Tab vào nhóm (món đầu tiên), mũi tên xuống tới Gà rang gừng.
    await tabTo(page, dialog.getByRole('radio', { name: 'Thịt rang cháy cạnh', exact: true }));
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await expect(dialog.getByRole('radio', { name: 'Gà rang gừng' })).toBeChecked();
    await expect(dialog).toContainText(
      'Cá kho riềng ×1 → Gà rang gừng ×1 · Tiền đơn giữ nguyên 130.000đ',
    );
    await expect(dialog.getByLabel('Lời nhắn cho người đặt')).toHaveValue('Quán báo hết món');

    await tabTo(page, dialog.getByRole('button', { name: 'Đổi món', exact: true }));
    await page.keyboard.press('Enter');

    await expect(page.getByText('Đã đổi món cho Trung Nguyễn')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(openButton).toBeFocused();
    expect(swapCall(backend).map((r) => r.body)).toEqual([
      { orderItemId: fishLine.id, qty: 1, toMenuItemId: 2003, note: 'Quán báo hết món' },
    ]);
    const saved = backend.db.orders.find((candidate) => candidate.id === order.id);
    expect(saved?.total).toBe(130000);
    expect(saved?.lines.map((line) => [line.dish_name, line.qty, line.swapped_from])).toEqual([
      ['Cá kho riềng', 1, null],
      ['Thịt rang cháy cạnh', 1, null],
      ['Gà rang gừng', 1, 'Cá kho riềng'],
    ]);

    // Dòng đã đổi: nhãn "Đã đổi", chi tiết hiện khi focus (bàn phím) hoặc chạm.
    const chip = deliveryList(page).getByRole('button', { name: 'Đã đổi' });
    await expect(chip).toBeVisible();
    await expect(chip).toHaveAccessibleDescription('từ Cá kho riềng · Quán báo hết món');
    const detail = await chipDetail(page, chip);
    await expect(detail).toBeHidden();
    await chip.focus();
    await expect(detail).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('swap-admin-row.png') });
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    await checkA11y(page, 'delivery-after-swap');
  });

  test('đổi sang món ngoài thực đơn của quán', async ({ page, backend }) => {
    backend.db.dishes = [
      ...backend.db.dishes,
      { id: 7, name: 'Trứng đúc thịt', default_price: 35000, tag: null, is_archived: false },
    ];
    const order = seedPaidOrder(backend.db);
    const fishLine = order.lines[0];
    await openDeliveryTab(page);

    await page.getByRole('button', { name: `Đổi món đơn ${order.code} của Trung Nguyễn` }).click();
    const dialog = page.getByRole('dialog', { name: 'Đổi món cho Trung Nguyễn' });
    await dialog.getByRole('radio', { name: 'Gà rang gừng' }).check();
    await dialog.getByLabel('Món khác của quán').selectOption({ label: 'Trứng đúc thịt' });
    // Chọn món ngoài thực đơn thì bỏ chọn món trong thực đơn.
    await expect(dialog.getByRole('radio', { name: 'Gà rang gừng' })).not.toBeChecked();
    await expect(dialog).toContainText(
      'Cá kho riềng ×2 → Trứng đúc thịt ×2 · Tiền đơn giữ nguyên 130.000đ',
    );
    await dialog.getByRole('button', { name: 'Đổi món', exact: true }).click();

    await expect(page.getByText('Đã đổi món cho Trung Nguyễn')).toBeVisible();
    expect(swapCall(backend).map((r) => r.body)).toEqual([
      { orderItemId: fishLine.id, qty: 2, toDishId: 7, note: 'Quán báo hết món' },
    ]);
    // Món ngoài thực đơn được thêm ẩn vào mâm hôm nay (người khác không đặt được).
    expect(backend.db.menuItems.find((item) => item.dish_id === 7)).toMatchObject({
      is_available: false,
      added_by_swap: true,
      price: 35000,
      taken: 2,
    });
    const list = deliveryList(page);
    await expect(list.getByText('Trứng đúc thịt ×2')).toBeVisible();
    // Chạm (hay bấm) vào nhãn cũng mở chi tiết, không chỉ di chuột.
    const chip = list.getByRole('button', { name: 'Đã đổi' });
    await chip.click();
    await expect(await chipDetail(page, chip)).toHaveText('từ Cá kho riềng · Quán báo hết món');
    await expect(await chipDetail(page, chip)).toBeVisible();

    // Trang chủ không hiện món chỉ dùng để đổi (không thành thẻ "Hết rồi").
    await page.goto('/');
    await expect(page.getByText('Gà rang gừng').first()).toBeVisible();
    await expect(page.getByText('Trứng đúc thịt')).toHaveCount(0);
  });

  test('lỗi từ máy chủ hiện ngay trong hộp', async ({ page, backend }) => {
    const order = seedPaidOrder(backend.db);
    await openDeliveryTab(page);

    await page.getByRole('button', { name: `Đổi món đơn ${order.code} của Trung Nguyễn` }).click();
    const dialog = page.getByRole('dialog', { name: 'Đổi món cho Trung Nguyễn' });
    await dialog.getByRole('button', { name: 'Đổi món', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Chọn món thay nhé.');
    expect(swapCall(backend)).toHaveLength(0);

    await dialog.getByRole('radio', { name: 'Gà rang gừng' }).check();
    // Người đặt vừa hủy đơn trong lúc admin đang chọn món.
    const saved = backend.db.orders.find((candidate) => candidate.id === order.id);
    if (saved) saved.status = 'cancelled';
    await dialog.getByRole('button', { name: 'Đổi món', exact: true }).click();

    await expect(dialog.getByRole('alert')).toHaveText(
      'Đơn đã hủy hoặc hết hạn nên không đổi món được nữa.',
    );
    await expect(dialog).toBeVisible();
    expect(swapCall(backend)).toHaveLength(1);
  });
});

test.describe('người đặt', () => {
  test.use({ persona: 'user' });

  test('thấy món đã đổi ở Đơn của tôi ngay khi admin đổi', async ({
    page,
    backend,
    checkA11y,
  }, testInfo) => {
    const order = seedPaidOrder(backend.db);
    await page.goto('/my-orders');
    const card = page.getByRole('article', { name: order.code });
    await expect(card.getByText('Cá kho riềng', { exact: true })).toBeVisible();
    await expect.poll(() => backend.realtime.topics).toContain(`realtime:my-orders-${USER_ID}`);

    // Admin đổi 2 Cá kho riềng sang Gà rang gừng; Realtime báo cột items_changed_at của đơn.
    const result = handleApi(backend.db, {
      method: 'POST',
      path: `/api/admin/orders/${order.id}/swap`,
      body: {
        orderItemId: order.lines[0].id,
        qty: 2,
        toMenuItemId: 2003,
        note: 'Quán báo hết món',
      },
      userId: ADMIN_ID,
      now: NOW,
    });
    expect(result?.status).toBe(200);
    expect(
      backend.realtime.emitChange('orders', { id: order.id, items_changed_at: NOW.toISOString() }),
    ).toBeGreaterThan(0);

    await expect(card.getByText('Gà rang gừng', { exact: true })).toBeVisible();
    await expect(card.getByText('đổi từ Cá kho riềng · Quán báo hết món')).toBeVisible();
    await expect(card.getByText('Cá kho riềng', { exact: true })).toHaveCount(0);
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('swap-my-orders.png') });
    await checkA11y(page, 'my-orders-swapped');
  });
});
