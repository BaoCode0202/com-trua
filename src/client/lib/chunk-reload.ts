// Tự tải lại trang khi không tải được một phần mã (chunk) của app.
// Hay gặp nhất sau mỗi lần deploy: tab đang mở vẫn trỏ tới file cũ đã bị thay bằng tên mới.

const STORAGE_KEY = 'com-trua:chunk-reload-at';
/** Trong khoảng này đã tự tải lại một lần rồi thì thôi, để không lặp tải lại mãi khi mất mạng. */
const RELOAD_COOLDOWN_MS = 30 * 1000;

export function shouldReloadAfterChunkError(lastReloadAt: number | null, now: number): boolean {
  if (lastReloadAt === null) return true;
  if (lastReloadAt > now) return false;
  return now - lastReloadAt > RELOAD_COOLDOWN_MS;
}

function readLastReloadAt(): number | null {
  try {
    const stored = Number(window.sessionStorage.getItem(STORAGE_KEY));
    return Number.isFinite(stored) && stored > 0 ? stored : null;
  } catch {
    return null;
  }
}

function rememberReloadAt(now: number): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, String(now));
  } catch {
    // Không lưu được thì vẫn tải lại; lần sau sẽ dừng ở màn lỗi có nút "Tải lại".
  }
}

/**
 * Vite bắn `vite:preloadError` khi không tải được chunk. Tải lại một lần để lấy bản mới; nếu vẫn
 * lỗi thì để lỗi đi tiếp tới màn lỗi của router (RouteErrorScreen) với nút "Tải lại".
 */
export function reloadOnChunkLoadError(): void {
  window.addEventListener('vite:preloadError', (event) => {
    const now = Date.now();
    if (!shouldReloadAfterChunkError(readLastReloadAt(), now)) return;
    event.preventDefault();
    rememberReloadAt(now);
    window.location.reload();
  });
}
