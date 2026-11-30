import { afterEach, describe, expect, test, vi } from 'vitest';

const sonner = vi.hoisted(() => ({
  calls: [] as string[],
  custom: vi.fn((_render: unknown, options: { id: string | number }) => {
    sonner.calls.push(`show:${options.id}`);
    return options.id;
  }),
  dismiss: vi.fn((id?: string | number) => {
    sonner.calls.push(`dismiss:${id ?? 'all'}`);
  }),
}));

vi.mock('sonner', () => ({ toast: { custom: sonner.custom, dismiss: sonner.dismiss } }));

// Mỗi test một bản mới của module: trạng thái "đã tải sonner", "Toaster đã gắn" không dính sang test sau.
async function loadModules() {
  vi.resetModules();
  const toast = await import('./toast');
  const ready = await import('./toaster-ready');
  return { ...toast, ...ready };
}

afterEach(() => {
  sonner.calls.length = 0;
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('showToast and dismissToast', () => {
  test('wait for the Toaster, then run in the order they were called', async () => {
    const { showToast, dismissToast, markToasterReady } = await loadModules();

    const id = showToast({ kind: 'success', title: 'Đã thêm vào mâm' });
    dismissToast(id);
    showToast({ kind: 'error', title: 'Mất kết nối mạng', id: 'network' });
    await Promise.resolve();
    expect(sonner.calls).toEqual([]);

    markToasterReady();

    await vi.waitFor(() =>
      expect(sonner.calls).toEqual([`show:${id}`, `dismiss:${id}`, 'show:network']),
    );
  });

  test('give every toast its own id unless one is passed', async () => {
    const { showToast } = await loadModules();

    const first = showToast({ kind: 'info', title: 'A' });
    const second = showToast({ kind: 'info', title: 'B' });

    expect(first).not.toBe(second);
    expect(showToast({ kind: 'info', title: 'C', id: 'same' })).toBe('same');
  });

  test('stop waiting with a warning when the Toaster never shows up, and retry later', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { showToast, markToasterReady } = await loadModules();

    showToast({ kind: 'info', title: 'Lạc mất' });
    await vi.advanceTimersByTimeAsync(15_000);
    expect(warn).toHaveBeenCalledOnce();
    expect(sonner.calls).toEqual([]);

    markToasterReady();
    const id = showToast({ kind: 'info', title: 'Lần sau' });
    await vi.waitFor(() => expect(sonner.calls).toEqual([`show:${id}`]));
  });
});
