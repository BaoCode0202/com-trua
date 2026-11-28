import { describe, expect, test } from 'vitest';
import { vietQrUrl } from './vietqr';

const BASE_INPUT = {
  bankBin: '970422',
  accountNo: '0123456789',
  accountName: 'NGUYEN VAN A',
  amount: 124000,
  content: 'CMA7K2Q9',
};

describe('vietQrUrl', () => {
  test('builds the VietQR Quick Link image for the transfer', () => {
    const url = new URL(vietQrUrl(BASE_INPUT));

    expect(url.origin).toBe('https://img.vietqr.io');
    expect(url.pathname).toBe('/image/970422-0123456789-compact2.png');
    expect(url.searchParams.get('amount')).toBe('124000');
    expect(url.searchParams.get('addInfo')).toBe('CMA7K2Q9');
    expect(url.searchParams.get('accountName')).toBe('NGUYEN VAN A');
  });

  test('uses another template when asked', () => {
    expect(new URL(vietQrUrl({ ...BASE_INPUT, template: 'qr_only' })).pathname).toBe(
      '/image/970422-0123456789-qr_only.png',
    );
  });

  test('encodes text so it cannot break out of the URL', () => {
    const url = new URL(
      vietQrUrl({ ...BASE_INPUT, content: 'HOAN CMA7K2Q9&amount=1', accountName: 'A/B?C' }),
    );

    expect(url.searchParams.get('addInfo')).toBe('HOAN CMA7K2Q9&amount=1');
    expect(url.searchParams.get('amount')).toBe('124000');
    expect(url.searchParams.get('accountName')).toBe('A/B?C');
  });

  test('never asks for a negative or fractional amount', () => {
    expect(new URL(vietQrUrl({ ...BASE_INPUT, amount: -5 })).searchParams.get('amount')).toBe('0');
    expect(new URL(vietQrUrl({ ...BASE_INPUT, amount: 1000.6 })).searchParams.get('amount')).toBe(
      '1001',
    );
  });
});
