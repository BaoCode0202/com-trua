// Chống mở DevTools ở production (PLAN mục 6, 16). Chỉ để RĂN ĐE, không phải lớp bảo mật: giá,
// quyền và mọi quy tắc nằm ở database và Worker. Phát hiện DevTools thì chuyển sang trang khác.
//
// Chỉ bật khi đủ cả ba:
// - bản build production;
// - đã đặt biến build VITE_DDT_MD5 (md5 của key bí mật; mở `?ddtk=<key>` để tự bỏ chặn). Chưa đặt
//   thì không bật, để không tự khoá chính mình;
// - máy có chuột (desktop). Trên điện thoại, các cách phát hiện dựa vào kích thước cửa sổ hay thời
//   gian dễ báo nhầm, mà báo nhầm là đẩy người đặt cơm thật đi chỗ khác.
// Thư viện tải riêng lúc trình duyệt rảnh, không nằm trong bundle trang chủ.

const REDIRECT_URL = 'https://thuvienphapluat.vn/';
const IDLE_FALLBACK_MS = 2000;
/** Trang bận mãi thì vẫn bật sau chừng này, không chờ "rảnh" vô hạn. */
const IDLE_TIMEOUT_MS = 5000;

export interface DevtoolsGuardConditions {
  isProduction: boolean;
  bypassMd5: string | undefined;
  hasFinePointer: boolean;
}

export function shouldEnableDevtoolsGuard(conditions: DevtoolsGuardConditions): boolean {
  return (
    conditions.isProduction && Boolean(conditions.bypassMd5?.trim()) && conditions.hasFinePointer
  );
}

function hasFinePointer(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
}

function whenIdle(task: () => void): void {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(task, { timeout: IDLE_TIMEOUT_MS });
  } else window.setTimeout(task, IDLE_FALLBACK_MS);
}

async function startGuard(bypassMd5: string): Promise<void> {
  const { default: disableDevtool } = await import('disable-devtool');
  const detector = disableDevtool.DetectorType;
  disableDevtool({
    md5: bypassMd5,
    disableMenu: true,
    // Bỏ các cách phát hiện theo kích thước cửa sổ (Size) và theo thời gian (Performance,
    // Debugger): dễ báo nhầm khi phóng to, có thanh bên, hay máy chậm.
    detectors: [
      detector.RegToString,
      detector.DefineId,
      detector.DateToString,
      detector.FuncToString,
      detector.DebugLib,
    ],
    ondevtoolopen: () => window.location.replace(REDIRECT_URL),
  });
}

export function enableDevtoolsGuard(): void {
  const bypassMd5 = import.meta.env.VITE_DDT_MD5?.trim();
  const conditions = {
    isProduction: import.meta.env.PROD,
    bypassMd5,
    hasFinePointer: hasFinePointer(),
  };
  if (!bypassMd5 || !shouldEnableDevtoolsGuard(conditions)) return;
  whenIdle(() => {
    startGuard(bypassMd5).catch((error: unknown) => {
      console.warn('Không bật được chống DevTools:', error instanceof Error ? error.name : error);
    });
  });
}
