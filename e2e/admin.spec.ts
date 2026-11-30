import { TODAY_MENU_ID } from './fixtures/db';
import { receivePayment, seedOrder, seedSuspect } from './fixtures/scenarios';
import { expect, test } from './fixtures/test';

// Kịch bản 6–7: admin publish menu (người đặt thấy ngay), admin xử lý giao dịch nghi trùng.

test.use({ persona: 'admin' });

test('admin publish menu nháp, người đặt mở trang chủ thấy mâm', async ({
  page,
  backend,
  openPageAs,
  checkA11y,
}) => {
  const menu = backend.db.menus.find((candidate) => candidate.id === TODAY_MENU_ID);
  if (!menu) throw new Error('Thiếu menu hôm nay');
  Object.assign(menu, { status: 'draft', published_at: null });

  await page.goto('/admin/menu');
  await expect(page.getByRole('heading', { level: 1, name: /Menu thứ Hai 30\/11/ })).toBeVisible();
  await expect(page.getByText('Nháp · chưa ai thấy')).toBeVisible();
  await checkA11y(page, 'admin-menu');

  const publishButton = page.getByRole('button', { name: 'Publish & báo Discord' });
  await publishButton.click();
  const confirm = page.getByRole('alertdialog', { name: 'Publish menu thứ Hai 30/11?' });
  await expect(confirm).toBeVisible();
  await checkA11y(page, 'publish-dialog', '[role="alertdialog"]');
  await confirm.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText(/^Đang mở · chốt 10:00/)).toBeVisible();
  expect(menu.status).toBe('published');

  const userPage = await openPageAs('user');
  await userPage.goto('/');
  await expect(userPage.getByRole('button', { name: 'Chọn Cá kho riềng' })).toBeVisible();
});

test('admin bỏ qua giao dịch nghi trùng, có toast', async ({ page, backend, checkA11y }) => {
  const order = seedOrder(backend.db);
  receivePayment(backend.db, order.id, order.total, 92704);
  seedSuspect(backend.db, 92704, 92811);

  await page.goto('/admin/orders');
  await expect(page.getByRole('heading', { level: 1, name: 'Đơn hàng · 30/11' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Quản trị' })).toContainText('1 việc còn tồn');

  for (const tab of ['Gửi quán', 'Phát cơm', 'Cần hoàn tiền']) {
    await page.getByRole('tab', { name: new RegExp(`^${tab}`) }).click();
    await expect(page.getByRole('tab', { name: new RegExp(`^${tab}`) })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('tabpanel')).not.toContainText('Đang tải');
    await checkA11y(page, `admin-orders-${tab}`);
  }

  await page.getByRole('tab', { name: 'Giao dịch chưa khớp (1)' }).click();
  await expect(page.getByRole('heading', { name: 'Nghi trùng · cần kiểm tra (1)' })).toBeVisible();
  await checkA11y(page, 'admin-orders-transactions');

  const dismiss = page.getByRole('button', { name: 'Bỏ qua (đúng là trùng) · GD 92811' });
  await dismiss.click();
  const dialog = page.getByRole('dialog', { name: 'Bỏ qua GD 92811 · 124.000đ?' });
  await expect(dialog).toBeVisible();
  await checkA11y(page, 'dismiss-suspect-dialog', '[role="dialog"]');
  await dialog.getByLabel('Lý do bỏ qua').fill('trùng với GD 92704, ngân hàng chỉ có 1 khoản');
  await dialog.getByRole('button', { name: 'Bỏ qua', exact: true }).click();

  await expect(page.getByText('Đã bỏ qua GD 92811')).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Mọi giao dịch đều đã khớp đơn')).toBeVisible();
  expect(backend.db.suspects[0]).toMatchObject({
    resolution: 'dismissed',
    resolution_note: 'trùng với GD 92704, ngân hàng chỉ có 1 khoản',
  });
  const dismissCall = backend.requests.find((r) =>
    r.url.endsWith('/api/admin/suspects/92811/dismiss'),
  );
  expect(dismissCall?.body).toEqual({ note: 'trùng với GD 92704, ngân hàng chỉ có 1 khoản' });
});

test('admin ghi nhận giao dịch nghi trùng: phải ghi lý do', async ({
  page,
  backend,
  checkA11y,
}) => {
  const order = seedOrder(backend.db);
  receivePayment(backend.db, order.id, order.total, 92704);
  seedSuspect(backend.db, 92704, 92811);

  await page.goto('/admin/orders?tab=transactions');
  await page.getByRole('button', { name: 'Ghi nhận (là khoản khác) · GD 92811' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ghi nhận GD 92811 · 124.000đ là khoản khác?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Chỉ ghi nhận khi chắc chắn đây là một lần chuyển riêng');
  await checkA11y(page, 'accept-suspect-dialog', '[role="dialog"]');

  // Không có lý do thì không gửi gì lên Worker.
  await dialog.getByRole('button', { name: 'Ghi nhận', exact: true }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  expect(backend.requests.filter((r) => r.url.includes('/accept'))).toEqual([]);

  await dialog.getByLabel('Lý do ghi nhận').fill('app ngân hàng có 2 khoản riêng, cùng số tiền');
  await dialog.getByRole('button', { name: 'Ghi nhận', exact: true }).click();
  await expect(page.getByText('Đã ghi nhận GD 92811')).toBeVisible();
  await expect(dialog).toBeHidden();
  const acceptCall = backend.requests.find((r) =>
    r.url.endsWith('/api/admin/suspects/92811/accept'),
  );
  expect(acceptCall?.body).toEqual({ note: 'app ngân hàng có 2 khoản riêng, cùng số tiền' });
  expect(backend.db.suspects[0]).toMatchObject({ resolution: 'accepted' });
});

test('trang cài đặt admin', async ({ page, checkA11y }) => {
  await page.goto('/admin/settings');
  await expect(page.getByRole('heading', { level: 1, name: 'Cài đặt' })).toBeVisible();
  await expect(page.getByLabel('Số tài khoản')).toHaveValue('0123456789');
  await checkA11y(page, 'admin-settings');
});
