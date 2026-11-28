// Thao tác với trình duyệt trên trang thanh toán: chép chữ, lưu ảnh QR. Có đường lùi khi trình
// duyệt không cho (http thường, iframe, ảnh khác nguồn không cho CORS).

const PNG_TYPE = 'image/png';
const MIN_RASTER_SIZE = 720;

/** Chép `text`; không có Clipboard API (hoặc bị chặn) thì thử cách cũ. Trả về true khi chép được. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Bị chặn quyền: thử cách cũ bên dưới.
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Không đọc được ảnh QR'));
    image.src = src;
  });
}

/** VietQR trả ảnh SVG: vẽ lại thành PNG, vì thư viện ảnh của điện thoại không nhận SVG. */
async function toPng(blob: Blob): Promise<Blob> {
  if (!blob.type.includes('svg')) return blob;
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await loadImage(objectUrl);
    const scale = Math.max(1, MIN_RASTER_SIZE / Math.max(image.naturalWidth, 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Trình duyệt không vẽ được ảnh');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (png) => (png ? resolve(png) : reject(new Error('Không tạo được ảnh'))),
        PNG_TYPE,
      ),
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function clickLink(href: string, download?: string): void {
  const link = document.createElement('a');
  link.href = href;
  if (download) link.download = download;
  else {
    link.target = '_blank';
    link.rel = 'noopener';
  }
  document.body.append(link);
  link.click();
  link.remove();
}

/**
 * `downloaded`: đã lưu thành tệp PNG. `opened`: mở ảnh ở thẻ mới để người dùng tự lưu.
 * `failed`: không tải được ảnh và trình duyệt chặn mở thẻ mới (VD chặn cửa sổ bật lên).
 */
export type SaveImageResult = 'downloaded' | 'opened' | 'failed';

/** Mở ảnh ở thẻ mới; false nếu trình duyệt chặn. Ngắt `opener` để thẻ mới không điều khiển được trang này. */
function openInNewTab(url: string): boolean {
  const opened = window.open(url, '_blank');
  if (!opened) return false;
  opened.opener = null;
  return true;
}

/**
 * Các địa chỉ thử tải ảnh QR. img.vietqr.io chuyển `.png` sang `.svg` bằng một lần redirect không
 * kèm header CORS, nên trình duyệt chặn đọc `.png`; bản `.svg` thì cho đọc khác nguồn. Thử cả hai.
 */
export function imageCandidates(url: string): string[] {
  const svgUrl = url.replace(/\.(png|jpg)(\?|$)/, '.svg$2');
  return svgUrl === url ? [url] : [url, svgUrl];
}

/** Mạng chậm hay máy chủ ảnh không trả lời thì thôi, thử cách kế tiếp (không để nút treo mãi). */
const FETCH_TIMEOUT_MS = 8000;

async function fetchImage(url: string): Promise<Blob> {
  const response = await fetch(url, {
    mode: 'cors',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.blob();
}

/**
 * Lưu ảnh QR thành tệp PNG (ảnh SVG được vẽ lại thành PNG cho thư viện ảnh điện thoại). Máy chủ ảnh
 * không cho đọc khác nguồn thì mở ảnh ở thẻ mới để người dùng nhấn giữ và lưu.
 */
export async function saveImage(url: string, fileName: string): Promise<SaveImageResult> {
  for (const candidate of imageCandidates(url)) {
    try {
      const png = await toPng(await fetchImage(candidate));
      const objectUrl = URL.createObjectURL(png);
      clickLink(objectUrl, fileName);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
      return 'downloaded';
    } catch {
      // Thử địa chỉ kế tiếp.
    }
  }
  return openInNewTab(url) ? 'opened' : 'failed';
}
