import { describe, expect, test } from 'vitest';
import { adminDb } from './supabase';

const COMPLETE_ENV = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_for_tests_only',
} as Env;

describe('adminDb', () => {
  test.each([
    ['SUPABASE_URL', { ...COMPLETE_ENV, SUPABASE_URL: '' }],
    ['SUPABASE_SECRET_KEY', { ...COMPLETE_ENV, SUPABASE_SECRET_KEY: '' }],
  ])('fails fast with a clear message when %s is missing', (_name, env) => {
    expect(() => adminDb(env)).toThrow(/Thiếu SUPABASE_URL hoặc SUPABASE_SECRET_KEY/);
  });

  test('does not put the secret key in the error message', () => {
    const env = { ...COMPLETE_ENV, SUPABASE_URL: '' };

    expect(() => adminDb(env)).not.toThrow(/sb_secret_for_tests_only/);
  });

  test('builds a client for the configured project without making a network call', () => {
    // Act
    const db = adminDb(COMPLETE_ENV);

    // Assert
    expect(typeof db.auth.getUser).toBe('function');
    expect(typeof db.from).toBe('function');
  });
});
