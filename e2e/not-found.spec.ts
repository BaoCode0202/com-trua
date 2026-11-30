import { expect, test } from './fixtures/test';

// Kịch bản 8: đường dẫn lạ ra trang 404 (tải riêng), có tiêu đề tab riêng.

test.describe('khách', () => {
  test('đường dẫn lạ hiện trang 404 và nút về mâm hôm nay', async ({ page, checkA11y }) => {
    await page.goto('/khong-co-trang-nay');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Ối, trang này không có trong mâm!' }),
    ).toBeVisible();
    await expect(page).toHaveTitle('Không tìm thấy trang · Cơm Trưa nhà mình');
    await expect(page.getByRole('link', { name: 'Đơn của tôi' })).toHaveCount(0);
    await checkA11y(page, '404-anon');
    await page.getByRole('main').getByRole('link', { name: 'Về mâm hôm nay' }).click();
    await expect(page).toHaveURL('/');
  });
});

test.describe('người đặt đã đăng nhập', () => {
  test.use({ persona: 'user' });

  test('404 có thêm nút Đơn của tôi', async ({ page, checkA11y }) => {
    await page.goto('/khong-co-trang-nay');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Ối, trang này không có trong mâm!',
    );
    await expect(page.getByRole('main').getByRole('link', { name: 'Đơn của tôi' })).toBeVisible();
    await checkA11y(page, '404-user');
  });
});

test.describe('admin', () => {
  test.use({ persona: 'admin' });

  test('đường dẫn admin lạ hiện 404 trong khung admin', async ({ page, checkA11y }) => {
    await page.goto('/admin/khong-co');
    await expect(
      page.getByRole('heading', { name: 'Ối, trang này không có trong mâm!' }),
    ).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Quản trị' })).toBeVisible();
    await checkA11y(page, '404-admin');
    await page.getByRole('link', { name: 'Về trang quản trị' }).click();
    await expect(page).toHaveURL('/admin/menu');
  });
});
