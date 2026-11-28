import { describe, expect, test } from 'vitest';
import { buildMenuPublishedMessage, DISCORD_CONTENT_LIMIT } from './discord-messages';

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
