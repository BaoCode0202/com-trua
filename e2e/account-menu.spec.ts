import type { Page } from '@playwright/test';
import { AUTH_STORAGE_KEY } from './fixtures/constants';
import { expect, test } from './fixtures/test';

// Menu tài khoản ở header (Baro duyệt 2026-11-30): mở bằng chuột và bàn phím, từng mục dẫn đúng
// trang, "Trang quản trị" chỉ admin thấy, "Đăng xuất" thoát phiên. Menu tải riêng ở lần bấm đầu.

const USER_TRIGGER = 'Tài khoản của Trung Nguyễn';

async function openMenu(page: Page, triggerName = USER_TRIGGER) {
  await page.getByRole('button', { name: triggerName }).click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  return menu;
}

test.describe('người đặt', () => {
  test.use({ persona: 'user' });

  test('mở bằng chuột, đủ mục theo thứ tự, không có trang quản trị', async ({
    page,
    checkA11y,
  }, testInfo) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: /Trưa nay/ })).toBeVisible();
    const menu = await openMenu(page);
    await expect(menu).toContainText('Trung Nguyễn');
    await expect(menu).toContainText('trung@ticketbox.vn');
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Đơn của tôi',
      'Tài khoản nhận hoàn tiền',
      'Quyền riêng tư',
      'Đăng xuất',
    ]);
    await checkA11y(page, 'account-menu', '[role="menu"]');
    await checkA11y(page, 'home-with-account-menu');
    await page.screenshot({ path: testInfo.outputPath('account-menu.png') });

    // Popup nằm gọn trong màn hình (mobile 375), mỗi dòng cao ít nhất 44px.
    const box = await menu.boundingBox();
    const viewport = page.viewportSize();
    expect(box && viewport && box.x >= 0 && box.x + box.width <= viewport.width).toBe(true);
    for (const height of await menu
      .getByRole('menuitem')
      .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height))) {
      expect(height).toBeGreaterThanOrEqual(44);
    }
  });

  test('mở bằng bàn phím: mũi tên đi qua các mục, Esc đóng và trả focus', async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: USER_TRIGGER });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    // Mở bằng Enter (kể cả lần đầu, khi menu vừa tải xong) thì chọn sẵn mục đầu.
    const first = menu.getByRole('menuitem', { name: 'Đơn của tôi' });
    await expect(first).toBeFocused();
    expect(await first.evaluate((item) => item.matches(':focus-visible'))).toBe(true);
    await page.keyboard.press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: 'Tài khoản nhận hoàn tiền' })).toBeFocused();
    await page.keyboard.press('End');
    await expect(menu.getByRole('menuitem', { name: 'Đăng xuất' })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(page.getByRole('button', { name: USER_TRIGGER })).toBeFocused();

    // Lần sau dùng menu thật (đã tải): Space cũng mở và chọn mục đầu.
    await page.keyboard.press('Space');
    await expect(first).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });

  test('mũi tên lên mở menu và chọn mục cuối, cả lần đầu lẫn lần sau', async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: USER_TRIGGER });
    const signOutItem = page.getByRole('menu').getByRole('menuitem', { name: 'Đăng xuất' });
    for (const round of ['lần đầu', 'lần sau']) {
      await trigger.focus();
      await page.keyboard.press('ArrowUp');
      await expect(signOutItem, round).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(trigger, round).toBeFocused();
    }
  });

  test('các mục dẫn đúng trang', async ({ page }) => {
    await page.goto('/');
    await (await openMenu(page)).getByRole('menuitem', { name: 'Đơn của tôi' }).click();
    await expect(page).toHaveURL('/my-orders');
    await expect(page.getByRole('heading', { level: 1, name: 'Đơn của tôi' })).toBeVisible();

    await (
      await openMenu(page)
    )
      .getByRole('menuitem', { name: 'Tài khoản nhận hoàn tiền' })
      .click();
    await expect(page).toHaveURL('/my-orders#tai-khoan-nhan-hoan');
    const panelTitle = page.getByRole('heading', { name: 'Tài khoản nhận hoàn' });
    await expect(panelTitle).toBeFocused();
    await expect(panelTitle).toBeInViewport();

    await (await openMenu(page)).getByRole('menuitem', { name: 'Quyền riêng tư' }).click();
    await expect(page).toHaveURL('/privacy');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('đăng xuất ở trang chủ: header hiện lại nút Đăng nhập', async ({ page, backend }) => {
    await page.goto('/');
    await (await openMenu(page)).getByRole('menuitem', { name: 'Đăng xuất' }).click();
    await expect(page.getByRole('banner').getByRole('button', { name: 'Đăng nhập' })).toBeVisible();
    await expect(page.getByRole('button', { name: USER_TRIGGER })).toHaveCount(0);
    expect(await page.evaluate((key) => localStorage.getItem(key), AUTH_STORAGE_KEY)).toBeNull();
    expect(backend.requests.some((r) => r.url.includes('/auth/v1/logout'))).toBe(true);
  });

  test('đăng xuất ở trang cần đăng nhập: về trang chủ, không bật hộp đăng nhập', async ({
    page,
  }) => {
    await page.goto('/my-orders');
    await expect(page.getByRole('heading', { level: 1, name: 'Đơn của tôi' })).toBeVisible();
    await (await openMenu(page)).getByRole('menuitem', { name: 'Đăng xuất' }).click();
    await expect(page.getByRole('banner').getByRole('button', { name: 'Đăng nhập' })).toBeVisible();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test.describe('admin', () => {
  test.use({ persona: 'admin' });

  test('admin thấy Trang quản trị và vào được', async ({ page, checkA11y }) => {
    await page.goto('/');
    const menu = await openMenu(page, 'Tài khoản của Bảo Phạm');
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Đơn của tôi',
      'Tài khoản nhận hoàn tiền',
      'Trang quản trị',
      'Quyền riêng tư',
      'Đăng xuất',
    ]);
    await checkA11y(page, 'account-menu-admin', '[role="menu"]');
    await menu.getByRole('menuitem', { name: 'Trang quản trị' }).click();
    await expect(page).toHaveURL('/admin/menu');
  });
});
