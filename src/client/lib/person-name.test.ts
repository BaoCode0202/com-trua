import { describe, expect, test } from 'vitest';
import { getGivenName, getInitials, getMetadataName } from './person-name';

describe('getMetadataName (họ tên Google trong phiên đăng nhập)', () => {
  test('prefers full_name, like the trigger that creates the profile', () => {
    expect(getMetadataName({ full_name: 'Bảo Phạm Gia', name: 'Baro' })).toBe('Bảo Phạm Gia');
  });

  test('falls back to name when full_name is missing', () => {
    expect(getMetadataName({ name: 'Lan Nguyễn' })).toBe('Lan Nguyễn');
  });

  test('trims whitespace around the name', () => {
    expect(getMetadataName({ full_name: '  Lan Nguyễn ' })).toBe('Lan Nguyễn');
  });

  test('skips blank or non-text values', () => {
    expect(getMetadataName({ full_name: '   ', name: 'Lan' })).toBe('Lan');
    expect(getMetadataName({ full_name: 42, name: null })).toBeNull();
  });

  test('returns null when the session carries no metadata', () => {
    expect(getMetadataName(undefined)).toBeNull();
    expect(getMetadataName({})).toBeNull();
  });
});

describe('getGivenName (tên gọi trong lời chào)', () => {
  // Tên Google ở công ty theo kiểu "Tên Họ" (Baro chốt 28/11/2026): lấy từ ĐẦU TIÊN.
  test.each([
    ['Bảo Phạm Gia', 'Bảo'],
    ['Lan Nguyễn', 'Lan'],
    ['  Minh   Hoàng ', 'Minh'],
    ['Baro', 'Baro'],
  ])('greets %j as %j', (fullName, expected) => {
    expect(getGivenName(fullName)).toBe(expected);
  });

  test('returns null when there is no usable name', () => {
    expect(getGivenName('')).toBeNull();
    expect(getGivenName('   ')).toBeNull();
    expect(getGivenName(null)).toBeNull();
    expect(getGivenName(undefined)).toBeNull();
  });
});

describe('getInitials', () => {
  test('takes the first letters of the first and last words of a full name', () => {
    expect(getInitials('Lan Nguyễn')).toBe('LN');
  });

  test('skips the middle words of a longer name', () => {
    expect(getInitials('Nguyễn Thị Lan')).toBe('NL');
  });

  test('keeps Vietnamese letters with diacritics and upper-cases them', () => {
    expect(getInitials('đỗ ánh')).toBe('ĐÁ');
  });

  test('returns a single letter for a one-word name', () => {
    expect(getInitials('Baro')).toBe('B');
  });

  test('uses the part of an email before the @ sign', () => {
    expect(getInitials('lan.nguyen@ticketbox.vn')).toBe('LN');
  });

  test('ignores extra whitespace around and between words', () => {
    expect(getInitials('  Lan   Nguyễn  ')).toBe('LN');
  });

  test('returns an empty string when there is nothing to abbreviate', () => {
    expect(getInitials('   ')).toBe('');
  });
});
