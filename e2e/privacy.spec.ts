import { expect, test } from './fixtures/test';

// Trang chính sách quyền riêng tư: công khai (Google cần link này để "Publish app"), có link từ
// hộp đăng nhập.

test('khách chưa đăng nhập đọc được chính sách quyền riêng tư', async ({ page, checkA11y }) => {
  await page.goto('/privacy');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Chính sách quyền riêng tư' }),
  ).toBeVisible();
  await expect(page).toHaveTitle('Quyền riêng tư · Cơm Trưa nhà mình');
  await checkA11y(page, 'privacy');
});

test('hộp đăng nhập dẫn tới chính sách quyền riêng tư', async ({ page }) => {
  await page.goto('/?login=1');

  await page.getByRole('dialog').getByRole('link', { name: 'Quyền riêng tư' }).click();

  await expect(page).toHaveURL('/privacy');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
