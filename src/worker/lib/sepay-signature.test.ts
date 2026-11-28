import { describe, expect, test } from 'vitest';
import {
  freshTimestamp,
  MAX_CLOCK_SKEW_SECONDS,
  signSepayPayload,
  verifySepaySignature,
} from './sepay-signature';

const SECRET = 'test-secret-key';
const TIMESTAMP = '1764466560';
const BODY = '{"id":92704,"content":"CMA7K2Q9 chuyen tien","transferAmount":124000}';
const VIETNAMESE_BODY = '{"content":"CMA7K2Q9 chuyển tiền cơm"}';
const bytes = (text: string) => new TextEncoder().encode(text);

// Giá trị tham chiếu tính độc lập bằng thư viện hmac của Python, đúng công thức SePay ghi trong
// tài liệu: hash_hmac('sha256', $timestamp . '.' . $body, $secret).
const EXPECTED_BODY_SIGNATURE =
  'sha256=407d3644bb0ace283f369783784229902e08264ebb611aa4edd813b99eafcdc8';
const EXPECTED_VIETNAMESE_SIGNATURE =
  'sha256=f40cc9a67618d4f0a9aa7d1680aa2ef532b3d7a3da0c5211558866b9803dd65d';
const WRONG_SECRET_SIGNATURE =
  'sha256=6d73e7a7aea159014d8aa0bbde5ab0002324e71de665d289434a49ae07536fd8';

describe('signSepayPayload', () => {
  test('matches the HMAC that SePay documents', async () => {
    expect(await signSepayPayload(SECRET, TIMESTAMP, bytes(BODY))).toBe(EXPECTED_BODY_SIGNATURE);
  });

  test('signs the exact UTF-8 bytes of Vietnamese content', async () => {
    expect(await signSepayPayload(SECRET, TIMESTAMP, bytes(VIETNAMESE_BODY))).toBe(
      EXPECTED_VIETNAMESE_SIGNATURE,
    );
  });
});

describe('verifySepaySignature', () => {
  const valid = EXPECTED_BODY_SIGNATURE;

  test('accepts the signature SePay sends', async () => {
    expect(await verifySepaySignature(SECRET, TIMESTAMP, bytes(BODY), valid)).toBe(true);
  });

  test('accepts upper-case hex and surrounding spaces', async () => {
    expect(
      await verifySepaySignature(SECRET, TIMESTAMP, bytes(BODY), ` ${valid.toUpperCase()} `),
    ).toBe(true);
  });

  test.each([
    ['a missing header', undefined],
    ['an empty header', ''],
    ['the hex without the sha256= prefix', valid.slice('sha256='.length)],
    ['a truncated signature', valid.slice(0, -2)],
    ['a base64 signature', 'sha256=' + btoa('x'.repeat(32))],
  ])('rejects %s', async (_label, header) => {
    expect(await verifySepaySignature(SECRET, TIMESTAMP, bytes(BODY), header)).toBe(false);
  });

  test('rejects a body changed after signing', async () => {
    const tampered = BODY.replace('124000', '999000');

    expect(await verifySepaySignature(SECRET, TIMESTAMP, bytes(tampered), valid)).toBe(false);
  });

  test('rejects a signature made with another secret', async () => {
    expect(await verifySepaySignature(SECRET, TIMESTAMP, bytes(BODY), WRONG_SECRET_SIGNATURE)).toBe(
      false,
    );
  });

  test('rejects a valid signature replayed with another timestamp', async () => {
    expect(await verifySepaySignature(SECRET, '1764466999', bytes(BODY), valid)).toBe(false);
  });
});

describe('freshTimestamp', () => {
  const nowMs = Number(TIMESTAMP) * 1000;

  test('accepts a timestamp within five minutes either way', () => {
    expect(freshTimestamp(TIMESTAMP, nowMs)).toBe(TIMESTAMP);
    expect(
      freshTimestamp(String(Number(TIMESTAMP) - MAX_CLOCK_SKEW_SECONDS), nowMs),
    ).not.toBeNull();
    expect(
      freshTimestamp(String(Number(TIMESTAMP) + MAX_CLOCK_SKEW_SECONDS), nowMs),
    ).not.toBeNull();
  });

  test('rejects an old or far-future timestamp', () => {
    expect(
      freshTimestamp(String(Number(TIMESTAMP) - MAX_CLOCK_SKEW_SECONDS - 1), nowMs),
    ).toBeNull();
    expect(
      freshTimestamp(String(Number(TIMESTAMP) + MAX_CLOCK_SKEW_SECONDS + 1), nowMs),
    ).toBeNull();
  });

  test.each([undefined, '', 'abc', '1764466560.5', '-1764466560', '1'.repeat(20)])(
    'rejects the malformed timestamp %j',
    (header) => {
      expect(freshTimestamp(header, nowMs)).toBeNull();
    },
  );
});
