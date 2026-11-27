import { describe, expect, test } from 'vitest';
import { isAllowedEmail } from './email';

describe('isAllowedEmail', () => {
  test.each(['lan@ticketbox.vn', 'Baro@TicketBox.vn', 'a.b+c@ticketbox.vn'])(
    'accepts company address %s',
    (email) => {
      expect(isAllowedEmail(email)).toBe(true);
    },
  );

  test.each([
    'lan@gmail.com',
    'lan@ticketbox.vn.evil.com',
    'lan@evil-ticketbox.vn',
    'lan@sub.ticketbox.vn',
    'x@ticketbox.vn@evil.com',
    '@ticketbox.vn',
    'ticketbox.vn',
    '',
  ])('rejects %j', (email) => {
    expect(isAllowedEmail(email)).toBe(false);
  });
});
