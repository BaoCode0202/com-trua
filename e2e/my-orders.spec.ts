import { USER_ID } from './fixtures/db';
import { receivePayment, seedOrder } from './fixtures/scenarios';
import { expect, test } from './fixtures/test';

// Kịch bản 5: hủy đơn đã trả khi chưa lưu tài khoản nhận hoàn → form tài khoản → lưu → hủy, có
// dòng hoàn đang chờ.

test.use({ persona: 'user' });

test('hủy đơn đã trả: nhập tài khoản, lưu vào hồ sơ, đơn hủy và chờ hoàn', async ({
  page,
  backend,
  checkA11y,
}) => {
  const order = seedOrder(backend.db);
  receivePayment(backend.db, order.id, order.total, 92003);

  await page.goto('/my-orders');
  await expect(page.getByRole('heading', { level: 1, name: 'Đơn của tôi' })).toBeVisible();
  const card = page.getByRole('article', { name: order.code });
  await expect(card.getByText('Đã thanh toán')).toBeVisible();
  await checkA11y(page, 'my-orders');

  const cancelButton = card.getByRole('button', { name: `Hủy đơn ${order.code}` });
  await cancelButton.click();
  const dialog = page.getByRole('dialog', { name: 'Hủy đơn và nhận lại 124.000đ' });
  await expect(dialog).toBeVisible();
  await checkA11y(page, 'refund-form-dialog', '[role="dialog"]');

  // Esc đóng hộp, focus về nút Hủy đơn; mở lại để làm thật.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(cancelButton).toBeFocused();
  await cancelButton.click();

  await dialog.getByRole('button', { name: 'Hủy & hoàn tiền' }).click();
  await expect(dialog.locator('p').filter({ hasText: 'Chọn ngân hàng' })).toBeVisible();
  await dialog.getByLabel('Ngân hàng').selectOption('970436');
  await dialog.getByLabel('Số tài khoản').fill('0123 456 789');
  await dialog.getByLabel('Tên chủ tài khoản').fill('Nguyễn Văn Trung');
  await dialog.getByRole('button', { name: 'Hủy & hoàn tiền' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText(`Đã hủy đơn ${order.code}`)).toBeVisible();
  await expect(card.getByText('Đã hủy', { exact: true })).toBeVisible();
  await expect(card.getByText('Đang chờ hoàn 124.000đ')).toBeVisible();

  const profile = backend.db.profiles.find((candidate) => candidate.id === USER_ID);
  expect(profile).toMatchObject({
    refund_bank_code: '970436',
    refund_account_no: '0123456789',
    refund_account_name: 'NGUYEN VAN TRUNG',
  });
  expect(backend.db.refunds).toMatchObject([
    { order_id: order.id, amount: 124000, status: 'pending', to_account_no: '0123456789' },
  ]);
  await checkA11y(page, 'my-orders-after-cancel');
});
