import { describe, expect, test } from 'vitest';
import { createMenuToast, emptyCopyToast } from './menu-feedback';

const SOURCE = 'thứ Sáu 27/11';

describe('createMenuToast', () => {
  test('says nothing when an empty menu is created or dishes were copied', () => {
    expect(createMenuToast({ status: 'skipped' }, SOURCE)).toBeNull();
    expect(createMenuToast({ status: 'copied', count: 10 }, SOURCE)).toBeNull();
  });

  test('reports a copy failure after the menu was created, without saying creation failed', () => {
    const toast = createMenuToast({ status: 'failed', error: new Error('boom') }, SOURCE);

    expect(toast).toEqual({
      kind: 'warning',
      title: 'Đã tạo menu nhưng chưa copy được món.',
      description: 'Bạn bấm "Copy menu hôm trước" lần nữa nhé.',
    });
    expect(toast?.title).not.toContain('Chưa tạo được menu');
  });

  test('tells the admin when the copy found no dish left to copy', () => {
    expect(createMenuToast({ status: 'copied', count: 0 }, SOURCE)).toEqual(emptyCopyToast(SOURCE));
  });
});

describe('emptyCopyToast', () => {
  test('is an info toast naming the source menu', () => {
    expect(emptyCopyToast(SOURCE)).toEqual({
      kind: 'info',
      title: 'Menu thứ Sáu 27/11 không còn món nào để copy',
      description: 'Các món đó đã lưu trữ hết. Bạn thêm món từ Thư viện món nhé.',
    });
  });
});
