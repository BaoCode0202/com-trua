import { expect, test } from './fixtures/test';

// Kịch bản 1 (PLAN mục 18): khách chưa đăng nhập mở hộp đăng nhập. Hộp được tải riêng chỉ khi URL
// có `?login=1` (Phase 10), Esc đóng hộp và focus về lại nút đã mở.

test('khách mở hộp đăng nhập bằng ?login=1, Esc đóng và trả focus', async ({ page, checkA11y }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: /Trưa nay/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chọn Cá kho riềng' })).toBeVisible();
  await checkA11y(page, 'home-anon');

  const loginButton = page.getByRole('banner').getByRole('button', { name: 'Đăng nhập' });
  await loginButton.click();
  await expect(page).toHaveURL(/[?&]login=1/);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Tiếp tục với Google' })).toBeFocused();
  await checkA11y(page, 'login-dialog', '[role="dialog"]');

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).not.toHaveURL(/login=1/);
  await expect(loginButton).toBeFocused();
});

test('mở thẳng đường dẫn có ?login=1 thì hộp đăng nhập hiện ngay', async ({ page }) => {
  await page.goto('/?login=1');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Tiếp tục với Google' })).toBeFocused();
  // Tab không thoát khỏi hộp (bẫy focus).
  for (let step = 0; step < 4; step += 1) {
    await page.keyboard.press('Tab');
    await expect(dialog.locator(':focus')).toHaveCount(1);
  }
});
