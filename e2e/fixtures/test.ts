import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Browser, type Page, type TestInfo } from '@playwright/test';
import { FakeBackend } from './backend';
import type { Persona } from './session';

// `test` của bộ E2E: mỗi test có một backend giả riêng, context mặc định đã gắn vai trò
// (`test.use({ persona: 'user' })`), và hai trình kiểm tra dùng xuyên suốt:
// - `checkA11y`: axe (WCAG 2.0/2.1 A, AA), hỏng khi có lỗi mức serious hoặc critical;
// - tự bắt lỗi JS trong trang và vi phạm CSP, test hỏng nếu có.

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

interface E2EFixtures {
  persona: Persona;
  backend: FakeBackend;
  /** Lỗi JS và vi phạm CSP của mọi trang trong test (kiểm tra lúc kết thúc). */
  pageProblems: string[];
  /** Mở thêm một trang với vai trò khác, dùng chung backend (VD admin publish, người đặt xem). */
  openPageAs: (persona: Persona) => Promise<Page>;
  /** Chạy axe trên cả trang hoặc chỉ trong `include` (VD hộp thoại đang mở). */
  checkA11y: (page: Page, label: string, include?: string) => Promise<void>;
}

/**
 * Chờ các hiệu ứng có hồi kết (hộp thoại mờ dần hiện ra, toast trượt vào) chạy xong: axe đo độ
 * tương phản trên màu đang hiện, đo giữa chừng hiệu ứng sẽ báo sai. Base UI gắn
 * `data-starting-style` một khung hình rồi mới chạy transition, nên chờ cả hai điều kiện, qua hai
 * khung hình, rồi kiểm tra lại. Bỏ qua hiệu ứng lặp vô hạn (khung nhấp nháy khi tải, hơi bốc lên).
 */
async function settleAnimations(page: Page): Promise<void> {
  const isSettled = () =>
    !document.querySelector(
      '[data-starting-style], [data-ending-style], [data-sonner-toast][data-mounted="false"]',
    ) &&
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== 'running' ||
          animation.effect?.getComputedTiming().iterations === Infinity,
      );
  const nextFrames = () =>
    new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  await page.waitForFunction(isSettled);
  await page.evaluate(nextFrames);
  await page.waitForFunction(isSettled);
}

function watchProblems(page: Page, problems: string[]): void {
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    const text = message.text();
    if (message.type() === 'error' && /Content Security Policy|Refused to/i.test(text)) {
      problems.push(`csp: ${text}`);
    }
  });
}

async function newPage(
  browser: Browser,
  testInfo: TestInfo,
  backend: FakeBackend,
  persona: Persona,
  problems: string[],
): Promise<Page> {
  const { viewport, baseURL, locale, timezoneId, hasTouch } = testInfo.project.use;
  const context = await browser.newContext({ viewport, baseURL, locale, timezoneId, hasTouch });
  await backend.attach(context, persona);
  const page = await context.newPage();
  watchProblems(page, problems);
  return page;
}

export const test = base.extend<E2EFixtures>({
  persona: ['anon', { option: true }],
  // eslint-disable-next-line no-empty-pattern -- Playwright đọc tham số đầu làm danh sách fixture
  backend: async ({}, use) => {
    const backend = new FakeBackend();
    await use(backend);
    expect(backend.unexpected, 'Request ngoài kịch bản giả').toEqual([]);
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright đọc tham số đầu làm danh sách fixture
  pageProblems: async ({}, use) => {
    const problems: string[] = [];
    await use(problems);
    expect(problems, 'Lỗi JS hoặc vi phạm CSP trong trang').toEqual([]);
  },
  context: async ({ context, backend, persona }, use) => {
    await backend.attach(context, persona);
    await use(context);
  },
  page: async ({ page, pageProblems }, use) => {
    watchProblems(page, pageProblems);
    await use(page);
  },
  openPageAs: async ({ browser, backend, pageProblems }, use, testInfo) => {
    const opened: Page[] = [];
    await use(async (persona) => {
      const page = await newPage(browser, testInfo, backend, persona, pageProblems);
      opened.push(page);
      return page;
    });
    await Promise.all(opened.map((page) => page.context().close()));
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright đọc tham số đầu làm danh sách fixture
  checkA11y: async ({}, use, testInfo) => {
    await use(async (page, label, include) => {
      await settleAnimations(page);
      let builder = new AxeBuilder({ page }).withTags(AXE_TAGS);
      if (include) builder = builder.include(include);
      const { violations } = await builder.analyze();
      const blocking = violations.filter((v) => v.impact && BLOCKING_IMPACTS.has(v.impact));
      const report = blocking.map((v) => {
        const nodes = v.nodes.map((node) => {
          const data = node.any[0]?.data as Record<string, unknown> | undefined;
          const detail = data?.contrastRatio
            ? ` (${String(data.fgColor)} / ${String(data.bgColor)} = ${String(data.contrastRatio)}, ${String(data.messageKey ?? '')})`
            : '';
          return `${node.target.join(' ')}${detail}`;
        });
        return `[${v.impact}] ${v.id}: ${v.help}\n  ${nodes.join('\n  ')}`;
      });
      await testInfo.attach(`axe-${label}`, {
        body: JSON.stringify(violations, null, 2),
        contentType: 'application/json',
      });
      expect(report, `axe: ${label}`).toEqual([]);
    });
  },
});

export { expect };
