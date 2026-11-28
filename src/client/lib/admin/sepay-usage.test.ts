import { describe, expect, test } from 'vitest';
import { sepayUsage } from './sepay-usage';

const QUOTA = 50;

describe('sepayUsage', () => {
  test('under the quota says how many free transactions remain', () => {
    // Act
    const usage = sepayUsage(12, QUOTA);

    // Assert
    expect(usage).toEqual({
      tone: 'ok',
      percent: 24,
      valueNow: 12,
      valueText: '12 trên 50 giao dịch',
      note: 'Còn 38 giao dịch miễn phí trong gói Free của SePay tháng này.',
    });
  });

  test('turns the bar yellow from 80% of the quota', () => {
    expect(sepayUsage(40, QUOTA).tone).toBe('near');
    expect(sepayUsage(39, QUOTA).tone).toBe('ok');
  });

  test('says the free quota is used up when exactly reached', () => {
    const usage = sepayUsage(50, QUOTA);

    expect(usage.tone).toBe('near');
    expect(usage.percent).toBe(100);
    expect(usage.note).toBe('Đã dùng hết 50 giao dịch miễn phí của gói Free tháng này.');
  });

  test('over the quota uses the mockup wording with the real overflow and a full bar', () => {
    const usage = sepayUsage(186, QUOTA);

    expect(usage.tone).toBe('over');
    expect(usage.percent).toBe(100);
    expect(usage.valueNow).toBe(50);
    expect(usage.valueText).toBe('186 trên 50 giao dịch');
    expect(usage.note).toBe(
      'Đã vượt gói Free của SePay 136 giao dịch. Cân nhắc thu phí hoặc lên gói.',
    );
  });

  test('an empty month is an empty green bar', () => {
    expect(sepayUsage(0, QUOTA)).toMatchObject({ tone: 'ok', percent: 0, valueNow: 0 });
  });
});
