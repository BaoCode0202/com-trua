import { SUPABASE_URL } from './fixtures/constants';
import { receivePayment, seedOrder } from './fixtures/scenarios';
import { accessTokenFor } from './fixtures/session';
import { expect, test } from './fixtures/test';

// Kịch bản 2–4 (PLAN mục 18): đặt cơm, trả tiền, chuyển thiếu, hết hạn.

test.use({ persona: 'user' });

test('đặt món, thấy QR, tiền về thì sang trang thành công', async ({
  page,
  backend,
  checkA11y,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: /Trưa nay/ })).toBeVisible();
  await checkA11y(page, 'home-user');

  await page.getByRole('button', { name: 'Chọn Thịt rang cháy cạnh' }).click();
  await page.getByRole('button', { name: 'Chọn Gà rang gừng' }).click();
  await page.getByRole('button', { name: 'Thêm một suất Gà rang gừng' }).first().click();
  await page.getByRole('button', { name: 'Đặt cơm thôi!' }).click();

  await expect(page).toHaveURL(/\/orders\/[^/]+\/pay$/);
  const order = backend.db.orders.at(-1);
  if (!order) throw new Error('Chưa tạo được đơn');
  expect(order.lines.map((line) => [line.dish_name, line.qty])).toEqual([
    ['Thịt rang cháy cạnh', 1],
    ['Gà rang gừng', 2],
  ]);
  await expect(page.getByRole('img', { name: /Mã QR chuyển khoản 124\.000đ/ })).toBeVisible();
  await checkA11y(page, 'pay');

  // Tiền về: database đổi đơn sang "Đã thanh toán", Realtime báo cho trang thanh toán.
  await expect.poll(() => backend.realtime.topics).toContain(`realtime:order-${order.id}`);
  receivePayment(backend.db, order.id, order.total, 92001);
  expect(backend.realtime.emitChange('orders', { id: order.id, status: 'paid' })).toBe(1);

  await expect(page).toHaveURL(`/orders/${order.id}/success`);
  await expect(page.getByRole('heading', { level: 1, name: 'Mâm cơm đã được chốt' })).toBeVisible();
  await checkA11y(page, 'success');

  // Client Supabase mới (Phase 10, dựng từ auth-js + postgrest-js) phải gửi token của người đặt.
  const userToken = `Bearer ${accessTokenFor('user')}`;
  const restCalls = backend.requests.filter((r) => r.url.startsWith(`${SUPABASE_URL}/rest/v1/`));
  expect(restCalls.length).toBeGreaterThan(0);
  expect(restCalls.filter((r) => r.authorization !== userToken).map((r) => r.url)).toEqual([]);
  const apiCalls = backend.requests.filter((r) => r.url.includes('/api/'));
  expect(apiCalls.map((r) => r.authorization)).toEqual([userToken]);
});

test('chuyển thiếu thì trang thanh toán báo còn thiếu', async ({ page, backend, checkA11y }) => {
  const order = seedOrder(backend.db);
  receivePayment(backend.db, order.id, 100000, 92002);

  await page.goto(`/orders/${order.id}/pay`);
  // Desktop: "Mới nhận 100.000đ, còn thiếu 24.000đ"; mobile: "Còn thiếu 24.000đ".
  await expect(
    page
      .getByText(/còn thiếu 24\.000đ/i)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await expect(page.getByRole('img', { name: /Mã QR chuyển khoản 24\.000đ/ })).toBeVisible();
  await checkA11y(page, 'pay-underpaid');
});

test('hết hạn thì có dấu HẾT HẠN và nút đặt lại', async ({ page, backend, checkA11y }) => {
  const order = seedOrder(backend.db, {
    status: 'expired',
    payment_expires_at: new Date(Date.parse(backend.now.toISOString()) - 60_000).toISOString(),
  });

  await page.goto(`/orders/${order.id}/pay`);
  await expect(page.getByText('HẾT HẠN', { exact: true })).toBeVisible();
  const reorder = page.getByRole('button', { name: /^Đặt lại/ });
  await expect(reorder).toBeVisible();
  await checkA11y(page, 'pay-expired');

  await reorder.click();
  await expect(page).toHaveURL(/\/orders\/[^/]+\/pay$/);
  await expect(page).not.toHaveURL(`/orders/${order.id}/pay`);
  const portions = (lines: typeof order.lines) =>
    lines.map((line) => [line.menu_item_id, line.qty]);
  expect(portions(backend.db.orders.at(-1)?.lines ?? [])).toEqual(portions(order.lines));
});
