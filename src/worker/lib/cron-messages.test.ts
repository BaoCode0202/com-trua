import { describe, expect, test } from 'vitest';
import type { DishSummary } from '@shared/shop-summary';
import {
  buildForeignAccountAlert,
  buildMenuClosedMessage,
  buildReconciledMessage,
  buildRefundsMessage,
  buildShopSummaryMessage,
  type RefundNotice,
} from './cron-messages';
import { DISCORD_CONTENT_LIMIT } from './discord-messages';

const APP_URL = 'https://app.example';
const SUMMARY: DishSummary[] = [{ menuItemId: 3, dishName: 'Gà rang gừng', qty: 2, total: 84000 }];

describe('buildMenuClosedMessage', () => {
  test('gives the delivery time from Settings, or promises to tell later', () => {
    expect(buildMenuClosedMessage({ portions: 9, deliveryTime: '12:00:00' })).toBe(
      '🔒 Đã chốt mâm hôm nay: 9 suất. Cơm về lúc 12:00 nhé!',
    );
    expect(buildMenuClosedMessage({ portions: 9, deliveryTime: null })).toBe(
      '🔒 Đã chốt mâm hôm nay: 9 suất. Cơm tới sẽ báo cả nhà nhé!',
    );
  });
});

describe('buildShopSummaryMessage', () => {
  test('puts the shop message in a code block, with a link to that day', () => {
    const message = buildShopSummaryMessage({
      menuDate: '2026-11-30',
      summary: SUMMARY,
      simulatedCount: 0,
      appUrl: APP_URL,
    });

    expect(message).toBe(
      [
        '🧾 **Gửi quán · thứ Hai 30/11**',
        '```',
        'Cơm trưa thứ Hai 30/11:',
        '- Gà rang gừng x2',
        'Tổng: 2 suất',
        '```',
        '👉 https://app.example/admin/orders?date=2026-11-30',
      ].join('\n'),
    );
  });

  test('cannot be broken out of the code block by a dish name', () => {
    const message = buildShopSummaryMessage({
      menuDate: '2026-11-30',
      summary: [{ ...SUMMARY[0]!, dishName: 'Gà ```@everyone' }],
      simulatedCount: 0,
      appUrl: APP_URL,
    });

    expect(message.match(/```/g)).toHaveLength(2);
  });
});

describe('buildRefundsMessage', () => {
  const refund: RefundNotice = {
    amount: 42000,
    reason: 'admin_cancel',
    orderCode: 'CMJ8N2VA',
    customerName: 'Hà *Phương*\n@everyone',
    isSimulated: false,
  };

  test('keeps a customer name on one line with its formatting escaped', () => {
    const message = buildRefundsMessage([refund], APP_URL);

    expect(message).toContain(
      'cho Hà \\*Phương\\* \\@everyone (lý do: Admin hủy đơn · đơn CMJ8N2VA)',
    );
    expect(message.split('\n')).toHaveLength(2);
    expect(message).toContain('👉 https://app.example/admin/orders?tab=refunds');
  });

  test('stays within the Discord limit', () => {
    const many = Array.from({ length: 60 }, () => ({ ...refund, customerName: 'x'.repeat(80) }));

    expect(buildRefundsMessage(many, APP_URL).length).toBeLessThanOrEqual(DISCORD_CONTENT_LIMIT);
  });
});

describe('buildReconciledMessage', () => {
  test('lists what reconciliation recorded, with the transfer text kept inert', () => {
    const message = buildReconciledMessage(
      [
        {
          amount: 45000,
          orderCode: 'CMA7K2Q9',
          transferContent: 'com CMA7K2Q9',
          result: 'matched',
        },
        {
          amount: 20000,
          orderCode: null,
          transferContent: 'xem https://x.y\n**giả**',
          result: 'no_order',
        },
      ],
      APP_URL,
    );

    expect(message).toContain('🔎 **Đối soát SePay: 2 giao dịch webhook chưa ghi nhận**');
    expect(message).toContain('• Đã nhận đủ: 45.000đ · đơn CMA7K2Q9 · `com CMA7K2Q9`');
    expect(message).toContain('• Không khớp đơn · gán tay: 20.000đ · `xem https://x.y **giả**`');
  });
});

describe('buildForeignAccountAlert', () => {
  test('shows only the last 4 digits of each account', () => {
    const message = buildForeignAccountAlert({
      count: 2,
      accountNos: ['9988776655', '9988776655'],
      shopAccountNo: '0123456789',
      appUrl: APP_URL,
    });

    expect(message).toContain('vào tài khoản •••• 6655**');
    expect(message).toContain('trong Cài đặt (•••• 6789)');
    expect(message).not.toContain('9988776655');
  });
});
