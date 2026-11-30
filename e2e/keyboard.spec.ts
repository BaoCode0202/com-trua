import type { Page } from '@playwright/test';
import { receivePayment, seedOrder, seedSuspect } from './fixtures/scenarios';
import { expect, test } from './fixtures/test';

// Đi hết trang bằng phím Tab (Phase 10): mọi thứ bấm được đều tới được, theo thứ tự trên trang,
// và lúc nhận focus đều có viền focus nhìn thấy được.

interface TabStop {
  id: string;
  label: string;
  hasVisibleFocus: boolean;
}

// tabindex="-1": cố ý không nằm trong vòng Tab (VD các tab chưa chọn của role="tablist" đi bằng
// phím mũi tên, theo mẫu ARIA).
const INTERACTIVE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]',
]
  .map((selector) => `${selector}:not([tabindex="-1"])`)
  .join(', ');

/** Đánh số mọi phần tử bấm được đang hiện, theo thứ tự trên trang. */
async function markInteractive(page: Page): Promise<string[]> {
  return page.evaluate((selector) => {
    const visible = (element: Element) => {
      const style = getComputedStyle(element);
      return (
        element.getClientRects().length > 0 &&
        style.visibility !== 'hidden' &&
        !element.closest('[inert], [aria-hidden="true"]')
      );
    };
    return [...document.querySelectorAll(selector)].filter(visible).map((element, index) => {
      const id = `tab-${index}`;
      element.setAttribute('data-e2e-tab', id);
      return id;
    });
  }, INTERACTIVE);
}

async function currentStop(page: Page): Promise<TabStop | null> {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return null;
    const hasRing = (target: Element | null) => {
      if (!target) return false;
      const style = getComputedStyle(target);
      const hasOutline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
      return hasOutline || style.boxShadow !== 'none';
    };
    // Ô nhập có hậu tố (AffixInput) vẽ viền focus lên khung bọc ngoài (:focus-within).
    const frame = element.parentElement;
    return {
      id: element.getAttribute('data-e2e-tab') ?? `unmarked:${element.tagName}`,
      label: (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 40),
      hasVisibleFocus:
        element.matches(':focus-visible') &&
        (hasRing(element) || (frame?.matches(':focus-within') === true && hasRing(frame))),
    };
  });
}

/** Bấm Tab từ đầu trang tới khi quay vòng; trả về các điểm dừng theo thứ tự. */
async function tabThrough(page: Page, limit: number): Promise<TabStop[]> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const stops: TabStop[] = [];
  for (let step = 0; step < limit; step += 1) {
    await page.keyboard.press('Tab');
    const stop = await currentStop(page);
    // Ô giờ (<input type="time">) có nhiều ô con: Tab đi qua từng ô mà vẫn là một phần tử.
    if (stop && stop.id === stops.at(-1)?.id) continue;
    if (!stop || stops.some((seen) => seen.id === stop.id)) break;
    stops.push(stop);
  }
  return stops;
}

async function expectKeyboardReachable(page: Page): Promise<void> {
  const interactive = await markInteractive(page);
  const stops = await tabThrough(page, interactive.length * 3 + 5);
  expect(stops.map((stop) => stop.id)).toEqual(interactive);
  expect(stops.filter((stop) => !stop.hasVisibleFocus).map((stop) => stop.label)).toEqual([]);
}

test.describe('người đặt', () => {
  test.use({ persona: 'user' });

  test('trang chủ đi hết bằng bàn phím', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Chọn Cá kho riềng' })).toBeVisible();
    await expectKeyboardReachable(page);
  });

  test('menu tài khoản: mọi mục tới được bằng mũi tên, có viền focus', async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: 'Tài khoản của Trung Nguyễn' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    const names = await menu.getByRole('menuitem').allInnerTexts();
    // Enter chọn sẵn mục đầu, mũi tên xuống đi tiếp các mục sau.
    await expect(menu.getByRole('menuitem', { name: names[0] })).toBeFocused();
    const stops: TabStop[] = [];
    for (let step = 0; step < names.length; step += 1) {
      if (step > 0) await page.keyboard.press('ArrowDown');
      const stop = await currentStop(page);
      if (stop) stops.push(stop);
    }
    expect(stops.map((stop) => stop.label)).toEqual(names);
    expect(stops.filter((stop) => !stop.hasVisibleFocus).map((stop) => stop.label)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  });

  test('đơn của tôi đi hết bằng bàn phím', async ({ page, backend }) => {
    const order = seedOrder(backend.db);
    receivePayment(backend.db, order.id, order.total, 92010);
    await page.goto('/my-orders');
    await expect(page.getByRole('button', { name: `Hủy đơn ${order.code}` })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Lưu tài khoản' })).toBeVisible();
    await expectKeyboardReachable(page);
  });
});

test.describe('admin', () => {
  test.use({ persona: 'admin' });

  test('trang đơn hàng (tab giao dịch) đi hết bằng bàn phím', async ({ page, backend }) => {
    const order = seedOrder(backend.db);
    receivePayment(backend.db, order.id, order.total, 92704);
    seedSuspect(backend.db, 92704, 92811);
    await page.goto('/admin/orders?tab=transactions');
    await expect(
      page.getByRole('heading', { name: 'Nghi trùng · cần kiểm tra (1)' }),
    ).toBeVisible();
    await expectKeyboardReachable(page);

    // Thanh tab theo mẫu ARIA: chỉ tab đang chọn nằm trong vòng Tab, mũi tên đổi tab.
    const selected = page.getByRole('tab', { selected: true });
    await selected.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('tab', { name: /^Cần hoàn tiền/ })).toBeFocused();
  });

  test('trang menu và trang cài đặt đi hết bằng bàn phím', async ({ page }) => {
    await page.goto('/admin/menu');
    await expect(
      page.getByRole('heading', { level: 1, name: /Menu thứ Hai 30\/11/ }),
    ).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();
    await expectKeyboardReachable(page);

    await page.goto('/admin/settings');
    await expect(page.getByLabel('Số tài khoản')).toHaveValue('0123456789');
    await expectKeyboardReachable(page);
  });
});
