// Khoá service account giả cho test sao lưu Google Sheet: cặp RSA thật (ký và kiểm được JWT),
// tạo bằng WebCrypto nên chạy được cả trong Node lẫn Workers.

function toBase64(der: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(der)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function toPem(label: string, der: ArrayBuffer): string {
  const lines = toBase64(der).match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
}

export interface TestKeyPair {
  privatePem: string;
  publicPem: string;
}

export async function generateTestKeyPair(): Promise<TestKeyPair> {
  const pair = (await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair;
  const privateDer = (await crypto.subtle.exportKey('pkcs8', pair.privateKey)) as ArrayBuffer;
  const publicDer = (await crypto.subtle.exportKey('spki', pair.publicKey)) as ArrayBuffer;
  return {
    privatePem: toPem('PRIVATE KEY', privateDer),
    publicPem: toPem('PUBLIC KEY', publicDer),
  };
}

export const TEST_CLIENT_EMAIL = 'com-trua-sheets@demo.iam.gserviceaccount.com';

/** Nội dung file JSON khoá service account (như GOOGLE_SHEETS_SA_KEY). */
export function serviceAccountJson(privatePem: string): string {
  return JSON.stringify({
    type: 'service_account',
    client_email: TEST_CLIENT_EMAIL,
    private_key: privatePem,
  });
}
