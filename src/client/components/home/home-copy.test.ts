import { describe, expect, test } from 'vitest';
import {
  cartReminder,
  clockPhrase,
  closingSoonMinutes,
  heroIntro,
  menuDescription,
  portionsLabel,
  spokenRemaining,
} from './home-copy';

const OPEN = {
  phase: 'open' as const,
  itemCount: 10,
  cutoffClock: '10:00',
  deliveryTime: '11:45',
  otherDayLabel: null,
};

describe('clockPhrase', () => {
  test('reads a whole hour as "N giờ" and keeps minutes otherwise', () => {
    expect(clockPhrase('10:00')).toBe('10 giờ');
    expect(clockPhrase('10:30')).toBe('10 giờ 30');
    expect(clockPhrase('09:05')).toBe('9 giờ 05');
  });
});

describe('menuDescription', () => {
  test('says there is no extra charge when the fee is 0', () => {
    expect(menuDescription(10, { serviceFee: 0, maxQtyPerOrder: 10 })).toBe(
      '10 món · giá trọn suất, không phụ phí · mỗi đơn tối đa 10 suất',
    );
  });

  test('names the service fee per order when there is one', () => {
    expect(menuDescription(8, { serviceFee: 2000, maxQtyPerOrder: 6 })).toBe(
      '8 món · phí dịch vụ 2.000đ/đơn · mỗi đơn tối đa 6 suất',
    );
  });
});

describe('heroIntro', () => {
  test('open menu: dishes, cutoff and delivery time as in the mockup', () => {
    expect(heroIntro(OPEN)).toBe(
      'Quán đã dọn sẵn 10 món rồi. Chọn trước 10 giờ nhé, cơm về tận văn phòng lúc 11:45.',
    );
  });

  test('leaves out the delivery time when it is not set', () => {
    expect(heroIntro({ ...OPEN, deliveryTime: null })).toBe(
      'Quán đã dọn sẵn 10 món rồi. Chọn trước 10 giờ nhé.',
    );
  });

  test('names the day of a menu published ahead for another day', () => {
    expect(heroIntro({ ...OPEN, otherDayLabel: 'thứ Ba 01/12' })).toBe(
      'Quán đã dọn sẵn 10 món cho thứ Ba 01/12 rồi. Chọn trước 10 giờ hôm đó nhé, cơm về tận văn phòng lúc 11:45.',
    );
  });

  test('closed, no menu and shop closed each have their own line', () => {
    expect(heroIntro({ ...OPEN, phase: 'closed' })).toBe(
      'Mâm hôm nay đã chốt lúc 10 giờ, cơm về tận văn phòng lúc 11:45. Hẹn cả nhà trưa mai nhé!',
    );
    expect(heroIntro({ ...OPEN, phase: 'none', cutoffClock: null })).toBe(
      'Hôm nay chưa có mâm, chờ chút nhé. Quán dọn xong là món hiện ngay ở đây.',
    );
    expect(heroIntro({ ...OPEN, phase: 'shop-closed' })).toBe(
      'Hôm nay quán nghỉ, hẹn cả nhà hôm khác nhé!',
    );
  });
});

describe('cartReminder', () => {
  test('uses the payment window and the cutoff', () => {
    expect(cartReminder(15, '10:00')).toBe(
      'Quét QR trong 15 phút nhé. Đổi ý thì hủy trước 10 giờ, tiền về lại tài khoản của bạn.',
    );
  });
});

describe('portionsLabel', () => {
  test('shows chosen over allowed portions', () => {
    expect(portionsLabel(3, 10)).toBe('3/10 suất');
  });
});

describe('closingSoonMinutes', () => {
  const CLOSES_AT = '2026-11-30T03:00:00Z';

  test('is null while more than 15 minutes are left', () => {
    expect(closingSoonMinutes(CLOSES_AT, new Date('2026-11-30T02:44:00Z'))).toBeNull();
  });

  test('gives the minutes left inside the last 15 minutes', () => {
    expect(closingSoonMinutes(CLOSES_AT, new Date('2026-11-30T02:45:00Z'))).toBe(15);
    expect(closingSoonMinutes(CLOSES_AT, new Date('2026-11-30T02:52:10Z'))).toBe(8);
  });

  test('is null once the cutoff has passed', () => {
    expect(closingSoonMinutes(CLOSES_AT, new Date('2026-11-30T03:00:00Z'))).toBeNull();
  });
});

describe('spokenRemaining', () => {
  test('reads the seal clock as words', () => {
    expect(spokenRemaining('01:24')).toBe('1 giờ 24 phút');
    expect(spokenRemaining('02:00')).toBe('2 giờ');
    expect(spokenRemaining('00:08')).toBe('8 phút');
    expect(spokenRemaining('26:05')).toBe('26 giờ 5 phút');
  });
});
