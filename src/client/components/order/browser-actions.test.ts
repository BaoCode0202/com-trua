import { describe, expect, test } from 'vitest';
import { imageCandidates } from './browser-actions';

describe('imageCandidates', () => {
  test('tries the VietQR png first, then the svg it redirects to', () => {
    expect(
      imageCandidates(
        'https://img.vietqr.io/image/970422-0123-qr_only.png?amount=1000&addInfo=CM1',
      ),
    ).toEqual([
      'https://img.vietqr.io/image/970422-0123-qr_only.png?amount=1000&addInfo=CM1',
      'https://img.vietqr.io/image/970422-0123-qr_only.svg?amount=1000&addInfo=CM1',
    ]);
  });

  test('keeps a single candidate when there is nothing to swap', () => {
    expect(imageCandidates('https://example.test/qr.svg')).toEqual(['https://example.test/qr.svg']);
  });
});
