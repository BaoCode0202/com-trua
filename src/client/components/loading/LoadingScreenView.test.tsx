import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import indexHtml from '../../../../index.html?raw';
import { LoadingScreenView } from './LoadingScreenView';

const STATIC_COPY = /<!-- boot-screen:start -->([\s\S]*)<!-- boot-screen:end -->/;

/** Bỏ khác biệt do Prettier gây ra: xuống dòng, thụt lề, thứ tự class. */
function normalizeMarkup(html: string): string {
  return html
    .replace(/\s+/g, ' ')
    .replace(/\s*([<>])\s*/g, '$1')
    .replace(/class="([^"]*)"/g, (_match, classes: string) => {
      return `class="${classes.split(' ').sort().join(' ')}"`;
    })
    .trim();
}

describe('LoadingScreenView', () => {
  test('matches the static copy in index.html that shows before JS loads', () => {
    // Arrange
    const staticCopy = STATIC_COPY.exec(indexHtml)?.[1] ?? '';
    const rendered = renderToStaticMarkup(<LoadingScreenView variant="boot" />);
    const hint =
      'index.html lệch với <LoadingScreenView variant="boot" />. Chép đoạn HTML sau vào giữa ' +
      `hai dấu boot-screen trong index.html rồi chạy "npm run format":\n\n${rendered}\n`;

    // Act
    const normalizedStatic = normalizeMarkup(staticCopy);

    // Assert
    expect(normalizedStatic, hint).toBe(normalizeMarkup(rendered));
  });

  test('announces the first-load message as a polite status', () => {
    const markup = renderToStaticMarkup(<LoadingScreenView variant="boot" />);

    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain('aria-label="Đang dọn mâm"');
  });

  test('shows the sign-in confirmation copy on the auth variant', () => {
    const markup = renderToStaticMarkup(<LoadingScreenView variant="auth" />);

    expect(markup).toContain('Đang xác nhận đăng nhập');
    expect(markup).toContain('Xong là mâm của bạn được mang ra ngay');
    expect(markup).not.toContain('Đang dọn mâm');
  });

  test('hides the reload button until the wait has become slow', () => {
    const markup = renderToStaticMarkup(<LoadingScreenView variant="boot" />);

    expect(markup).not.toContain('Tải lại');
  });

  test('offers a reload button once the wait has become slow', () => {
    const markup = renderToStaticMarkup(<LoadingScreenView variant="boot" showReload />);

    expect(markup).toContain('Tải lại');
  });
});
