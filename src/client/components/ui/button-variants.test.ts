import { describe, expect, test } from 'vitest';
import { buttonVariants } from './button-variants';

// buttonVariants còn được dùng trực tiếp cho <Link>, không đi qua <Button>, nên tự nó phải gộp
// các class xung đột: chỉ giữ class đứng sau (của biến thể kết hợp).
describe('buttonVariants', () => {
  test('a text button keeps only its own auto height, not the size height', () => {
    const classes = buttonVariants({ variant: 'text', size: 'lg' }).split(' ');

    expect(classes).toContain('h-auto');
    expect(classes).not.toContain('h-[58px]');
  });

  test('an outline pill keeps only the thinner border of the compound variant', () => {
    const classes = buttonVariants({ variant: 'outline', size: 'pill' }).split(' ');

    expect(classes).toContain('border-2');
    expect(classes).not.toContain('border-[2.5px]');
  });

  test('a soft button keeps only the compound radius', () => {
    const classes = buttonVariants({ variant: 'soft', size: 'md' }).split(' ');

    expect(classes).toContain('rounded-lg');
    expect(classes).not.toContain('rounded-xl');
  });
});
