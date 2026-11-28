import { describe, expect, test } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  test('joins truthy class names and skips falsy ones', () => {
    // Arrange
    const isBusy = false;

    // Act
    const result = cn('flex', isBusy && 'opacity-50', undefined, 'gap-2');

    // Assert
    expect(result).toBe('flex gap-2');
  });

  test('lets a later utility override an earlier one of the same kind', () => {
    expect(cn('px-4 py-2', 'px-6')).toBe('py-2 px-6');
  });

  test('keeps a block shadow next to its shadow colour', () => {
    expect(cn('shadow-lg', 'shadow-nui')).toBe('shadow-lg shadow-nui');
  });

  test('replaces one block shadow with another', () => {
    expect(cn('shadow-lg', 'shadow-3xl')).toBe('shadow-3xl');
  });

  test('replaces a design radius with another, including the extended steps', () => {
    expect(cn('rounded-4xl', 'rounded-7xl')).toBe('rounded-7xl');
  });

  test('lets an arbitrary radius override a design radius', () => {
    expect(cn('rounded-6xl', 'rounded-[26px]')).toBe('rounded-[26px]');
  });

  test('keeps a fluid font size next to a text colour', () => {
    expect(cn('text-(length:--type-hero)', 'text-ink')).toBe('text-(length:--type-hero) text-ink');
  });

  test('keeps a font family next to a font weight', () => {
    expect(cn('font-display', 'font-extrabold')).toBe('font-display font-extrabold');
  });

  test('keeps a token colour and replaces it with a later one', () => {
    expect(cn('bg-son text-paper-raised', 'bg-ink')).toBe('text-paper-raised bg-ink');
  });
});
