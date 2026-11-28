import { describe, expect, test } from 'vitest';
import {
  buildMenuPublishedMessage,
  buildPaymentMessage,
  DISCORD_CONTENT_LIMIT,
  inlineUntrustedText,
} from './discord-messages';

const APP_URL = 'https://com-trua.comnhaminh.workers.dev';

describe('buildMenuPublishedMessage (PLAN mục 13, "mâm đã mở")', () => {
  test('follows the message template exactly', () => {
    // Act
    const message = buildMenuPublishedMessage({
      menuDate: '2026-11-30',
      closesAt: '2026-11-30T03:00:00Z',
      items: [
        { name: 'Thịt rang cháy cạnh', price: 40000 },
        { name: 'Cá kho riềng', price: 45000 },
      ],
      appUrl: APP_URL,
    });

    // Assert
    expect(message).toBe(
      [
        '🍱 **Mâm cơm thứ Hai 30/11 đã mở!** Chốt lúc 10:00 nhé cả nhà.',
        '• Thịt rang cháy cạnh — 40.000đ',
        '• Cá kho riềng — 45.000đ',
        `👉 Đặt tại: ${APP_URL}`,
      ].join('\n'),
    );
  });

  test('escapes Discord formatting characters typed into dish names', () => {
    const message = buildMenuPublishedMessage({
      menuDate: '2026-11-30',
      closesAt: '2026-11-30T03:00:00Z',
      items: [{ name: 'Cơm *đặc biệt* _cay_', price: 50000 }],
      appUrl: APP_URL,
    });

    expect(message).toContain('• Cơm \\*đặc biệt\\* \\_cay\\_ — 50.000đ');
  });

  test.each([
    ['strikethrough', '~~', '\\~\\~'],
    ['inline code', '`', '\\`'],
    ['spoiler', '||', '\\|\\|'],
    ['quote', '>', '\\>'],
    ['a backslash', '\\', '\\\\'],
  ])('escapes the %s marker', (_label, raw, escaped) => {
    const message = buildMenuPublishedMessage({
      menuDate: '2026-11-30',
      closesAt: '2026-11-30T03:00:00Z',
      items: [{ name: `Cơm ${raw}x${raw}`, price: 50000 }],
      appUrl: APP_URL,
    });

    expect(message).toContain(`• Cơm ${escaped}x${escaped} — 50.000đ`);
  });

  test('stays within the Discord length limit and keeps the link when the menu is huge', () => {
    // Arrange
    const items = Array.from({ length: 200 }, (_, index) => ({
      name: `Món thật là dài số ${index} cho đủ chữ`,
      price: 40000,
    }));

    // Act
    const message = buildMenuPublishedMessage({
      menuDate: '2026-11-30',
      closesAt: '2026-11-30T03:00:00Z',
      items,
      appUrl: APP_URL,
    });

    // Assert
    expect(message.length).toBeLessThanOrEqual(DISCORD_CONTENT_LIMIT);
    expect(message).toContain('• … và còn nữa');
    expect(message.endsWith(`👉 Đặt tại: ${APP_URL}`)).toBe(true);
  });
});

describe('buildPaymentMessage (#com-admin, có tiền vào)', () => {
  const BASE = {
    amount: 124000,
    orderCode: 'CMA7K2Q9',
    transferContent: 'CMA7K2Q9 chuyen tien com',
    result: 'matched' as const,
    appUrl: 'https://app.example',
  };

  test('says what happened, how much, which order, and links to the admin page', () => {
    expect(buildPaymentMessage(BASE)).toBe(
      [
        '💰 **Đã nhận đủ tiền**: 124.000đ · đơn CMA7K2Q9',
        'Nội dung chuyển khoản: `CMA7K2Q9 chuyen tien com`',
        '👉 https://app.example/admin/orders',
      ].join('\n'),
    );
  });

  test('leaves the order out when nothing matched', () => {
    const message = buildPaymentMessage({ ...BASE, orderCode: null, result: 'no_order' });

    expect(message.split('\n')[0]).toBe(
      '❓ **Tiền vào không khớp đơn nào** · vào trang admin gán tay: 124.000đ',
    );
  });

  test('cannot forge an extra line with a newline in the transfer content', () => {
    const forged = 'x\n💰 **Đã nhận đủ tiền**: 500.000đ · đơn CMAAAAAA';

    const lines = buildPaymentMessage({ ...BASE, transferContent: forged }).split('\n');

    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe(
      'Nội dung chuyển khoản: `x 💰 **Đã nhận đủ tiền**: 500.000đ · đơn CMAAAAAA`',
    );
  });
});

describe('inlineUntrustedText', () => {
  test('keeps a masked link as plain text inside a code span', () => {
    expect(inlineUntrustedText('[Hoàn tiền](https://evil.example)', 120)).toBe(
      '`[Hoàn tiền](https://evil.example)`',
    );
  });

  test('cannot break out of the code span with backticks', () => {
    expect(inlineUntrustedText('a` **b** `c', 120)).toBe("`a' **b** 'c`");
  });

  test('cuts long text and marks it', () => {
    const result = inlineUntrustedText('x'.repeat(200), 10);

    expect(result).toBe('`xxxxxxxxx…`');
  });

  test('shows a placeholder for empty content', () => {
    expect(inlineUntrustedText('  \n ', 120)).toBe('(trống)');
  });
});
