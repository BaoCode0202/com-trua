import { ALLOWED_EMAIL_DOMAIN } from './constants';

/** Email hợp lệ: đúng một dấu @, có phần tên, và domain trùng khớp hoàn toàn với domain công ty. */
export function isAllowedEmail(email: string): boolean {
  const parts = email.toLowerCase().split('@');
  if (parts.length !== 2) return false;

  const [localPart, domain] = parts;
  return localPart.length > 0 && domain === ALLOWED_EMAIL_DOMAIN;
}
