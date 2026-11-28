import { formatVnd } from '@shared/money';
import { formatVnClock, formatVnDayLabel } from '@shared/time';

// Nội dung tin Discord (PLAN mục 13). Emoji chỉ dùng ở Discord, không dùng trên giao diện web.

/** Giới hạn độ dài trường `content` của Discord. */
export const DISCORD_CONTENT_LIMIT = 2000;
const MORE_ITEMS_LINE = '• … và còn nữa';
const MARKDOWN_CHARACTERS = /([\\*_~`|>[\]()#@:<])/g;

/** Tên món do admin gõ: thoát ký tự định dạng để Discord hiện đúng chữ. */
export function escapeDiscordMarkdown(text: string): string {
  return text.replace(MARKDOWN_CHARACTERS, '\\$1');
}

export interface MenuPublishedMessageInput {
  /** Ngày của menu, "YYYY-MM-DD". */
  menuDate: string;
  /** Giờ chốt, ISO. */
  closesAt: string;
  /** Các món đang bán, theo thứ tự hiển thị. */
  items: readonly { name: string; price: number }[];
  appUrl: string;
}

/** "🍱 **Mâm cơm thứ Hai 30/11 đã mở!** Chốt lúc 10:00 nhé cả nhà." + danh sách món + link. */
export function buildMenuPublishedMessage(input: MenuPublishedMessageInput): string {
  const header =
    `🍱 **Mâm cơm ${formatVnDayLabel(input.menuDate)} đã mở!** ` +
    `Chốt lúc ${formatVnClock(input.closesAt)} nhé cả nhà.`;
  const footer = `👉 Đặt tại: ${input.appUrl}`;
  const itemLines = input.items.map(
    (item) => `• ${escapeDiscordMarkdown(item.name)} — ${formatVnd(item.price)}`,
  );

  // Chừa sẵn chỗ cho dòng "còn nữa" để tin không bao giờ vượt giới hạn.
  const budget = DISCORD_CONTENT_LIMIT - header.length - footer.length - MORE_ITEMS_LINE.length - 3;
  const kept: string[] = [];
  let used = 0;
  for (const line of itemLines) {
    if (used + line.length + 1 > budget) break;
    kept.push(line);
    used += line.length + 1;
  }
  const truncated = kept.length < itemLines.length;
  return [header, ...kept, ...(truncated ? [MORE_ITEMS_LINE] : []), footer].join('\n');
}

/** Nội dung chuyển khoản do người chuyển tự gõ: chỉ giữ chừng này ký tự trong tin Discord. */
const PAYMENT_CONTENT_LIMIT = 120;
const WHITESPACE_RUN = /\s+/g;
const BACKTICK = /`/g;

export type PaymentResult =
  'matched' | 'underpaid' | 'late_payment' | 'duplicate_payment' | 'no_order' | 'duplicate_suspect';

export interface PaymentMessageInput {
  amount: number;
  /** Mã đơn database đã khớp; null khi không khớp đơn nào. */
  orderCode: string | null;
  /** Nội dung chuyển khoản gốc: người chuyển tự gõ, coi là dữ liệu không tin được. */
  transferContent: string;
  result: PaymentResult;
  appUrl: string;
}

const PAYMENT_HEADLINES: Readonly<Record<PaymentResult, string>> = {
  matched: '💰 **Đã nhận đủ tiền**',
  underpaid: '⚠️ **Chuyển thiếu**',
  late_payment: '⏰ **Tiền về muộn** (đơn đã hết hạn hoặc bị hủy) · cần hoàn',
  duplicate_payment: '🔁 **Chuyển trùng** (đơn đã trả rồi) · cần hoàn',
  no_order: '❓ **Tiền vào không khớp đơn nào** · vào trang admin gán tay',
  // Đối soát đã ghi một giao dịch cùng tiền, cùng mã tham chiếu/giờ ngân hàng nhưng khác id
  // (migration 013): không ghi lần hai để khỏi cộng tiền hai lần.
  duplicate_suspect: '🧐 **Nghi trùng giao dịch đối soát đã ghi** · KHÔNG ghi, kiểm tra lại',
};

function truncate(text: string, limit: number): string {
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

/**
 * Chữ do người ngoài gõ (nội dung chuyển khoản) đưa vào Discord an toàn: gộp mọi xuống dòng và
 * khoảng trắng (không giả được dòng mới), rồi để trong khung code (không có link bấm được, không
 * định dạng, không tag). Dấu ` trong chữ đổi thành ' để không thoát được khỏi khung.
 */
export function inlineUntrustedText(text: string, limit: number): string {
  const flat = text.replace(WHITESPACE_RUN, ' ').trim().replace(BACKTICK, "'");
  return flat ? `\`${truncate(flat, limit)}\`` : '(trống)';
}

/** Tin `#com-admin` khi có tiền vào: kết quả khớp đơn, số tiền, mã đơn, nội dung chuyển khoản. */
export function buildPaymentMessage(input: PaymentMessageInput): string {
  const orderPart = input.orderCode ? ` · đơn ${escapeDiscordMarkdown(input.orderCode)}` : '';
  return [
    `${PAYMENT_HEADLINES[input.result]}: ${formatVnd(input.amount)}${orderPart}`,
    `Nội dung chuyển khoản: ${inlineUntrustedText(input.transferContent, PAYMENT_CONTENT_LIMIT)}`,
    `👉 ${input.appUrl}/admin/orders`,
  ].join('\n');
}

/** Tin `#com-trua` khi admin bấm "Cơm đã tới" (PLAN mục 13). */
export function buildDeliveredMessage(): string {
  return '🛶 Cơm về tới văn phòng rồi! Ra lấy kẻo nguội nha cả nhà.';
}
