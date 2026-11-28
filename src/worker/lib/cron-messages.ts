import { maskAccountNo } from '@shared/bank-account';
import { formatVnd } from '@shared/money';
import {
  REFUND_REASON_LABELS,
  shopMessage,
  totalPortions,
  type DishSummary,
  type RefundReason,
} from '@shared/shop-summary';
import { formatVnDayLabel } from '@shared/time';
import {
  DISCORD_CONTENT_LIMIT,
  escapeDiscordMarkdown,
  inlineUntrustedText,
} from './discord-messages';

// Tin Discord của cron (PLAN mục 12, 13). Emoji chỉ dùng ở Discord, không dùng trên giao diện web.

const WHITESPACE_RUN = /\s+/g;
const BACKTICK = /`/g;
const TIME_OF_DAY = /^(\d{2}):(\d{2})/;
const TRANSFER_CONTENT_LIMIT = 60;
const NAME_LIMIT = 60;

/** Chữ một dòng (tên Google của người đặt...): gộp xuống dòng, thoát định dạng Discord. */
function oneLine(text: string): string {
  return escapeDiscordMarkdown(text.replace(WHITESPACE_RUN, ' ').trim());
}

function truncateMessage(text: string): string {
  return text.length > DISCORD_CONTENT_LIMIT
    ? `${text.slice(0, DISCORD_CONTENT_LIMIT - 1)}…`
    : text;
}

/** "12:00:00" (cột time của Postgres) → "12:00"; dạng lạ → null. */
function clockOf(time: string | null): string | null {
  const match = time ? TIME_OF_DAY.exec(time) : null;
  return match ? `${match[1]}:${match[2]}` : null;
}

export interface MenuClosedMessageInput {
  /** Số suất đã trả bằng tiền thật. */
  portions: number;
  /** Giờ giao trong Cài đặt ("12:00:00"); null khi chưa điền. */
  deliveryTime: string | null;
}

/** `#com-trua`: "🔒 Đã chốt mâm hôm nay: 9 suất. Cơm về lúc 12:00 nhé!" */
export function buildMenuClosedMessage({ portions, deliveryTime }: MenuClosedMessageInput): string {
  const clock = clockOf(deliveryTime);
  const tail = clock ? `Cơm về lúc ${clock} nhé!` : 'Cơm tới sẽ báo cả nhà nhé!';
  return `🔒 Đã chốt mâm hôm nay: ${portions} suất. ${tail}`;
}

export interface ShopSummaryMessageInput {
  menuDate: string;
  summary: readonly DishSummary[];
  /** Số đơn trả bằng tiền giả lập, không tính vào bảng. */
  simulatedCount: number;
  appUrl: string;
}

/** `#com-admin` lúc chốt: bảng gửi quán trong khung code để chép thẳng sang Zalo. */
export function buildShopSummaryMessage(input: ShopSummaryMessageInput): string {
  const day = formatVnDayLabel(input.menuDate);
  const link = `👉 ${input.appUrl}/admin/orders?date=${input.menuDate}`;
  const simulatedNote =
    input.simulatedCount > 0
      ? [`(Không tính ${input.simulatedCount} đơn trả bằng tiền giả lập.)`]
      : [];
  if (totalPortions(input.summary) === 0) {
    return [
      `🧾 **Đã chốt mâm ${day}:** chưa có suất nào đã trả, khỏi gửi quán.`,
      ...simulatedNote,
      link,
    ].join('\n');
  }
  // Tên món do admin gõ: đổi ` thành ' để không thoát được khỏi khung code.
  const table = shopMessage(input.menuDate, input.summary).replace(BACKTICK, "'");
  return truncateMessage(
    [`🧾 **Gửi quán · ${day}**`, '```', table, '```', ...simulatedNote, link].join('\n'),
  );
}

export interface ClosingReminderMessageInput {
  minutesLeft: number;
  appUrl: string;
}

/** `#com-trua`: "⏰ Còn 15 phút là chốt mâm! Ai chưa đặt thì nhanh tay nha 👉 <APP_URL>" */
export function buildClosingReminderMessage(input: ClosingReminderMessageInput): string {
  return `⏰ Còn ${input.minutesLeft} phút là chốt mâm! Ai chưa đặt thì nhanh tay nha 👉 ${input.appUrl}`;
}

export interface RefundNotice {
  amount: number;
  reason: RefundReason;
  orderCode: string | null;
  /** null với hoàn tay cho giao dịch không khớp đơn nào. */
  customerName: string | null;
  isSimulated: boolean;
}

/** `#com-admin`: mỗi dòng hoàn mới một dòng "↩️ Cần hoàn 124.000đ cho Lan Nguyễn (lý do: ...)". */
export function buildRefundsMessage(refunds: readonly RefundNotice[], appUrl: string): string {
  const lines = refunds.map((refund) => {
    // Tên Google có thể rất dài: cắt bớt để 10 dòng vẫn nằm gọn trong một tin.
    const who = refund.customerName
      ? oneLine(refund.customerName.slice(0, NAME_LIMIT))
      : 'người chuyển (hoàn tay)';
    const order = refund.orderCode ? ` · đơn ${escapeDiscordMarkdown(refund.orderCode)}` : '';
    const simulated = refund.isSimulated ? ' · **giả lập, không chuyển tiền thật**' : '';
    return `↩️ Cần hoàn ${formatVnd(refund.amount)} cho ${who} (lý do: ${REFUND_REASON_LABELS[refund.reason]}${order})${simulated}`;
  });
  return truncateMessage([...lines, `👉 ${appUrl}/admin/orders?tab=refunds`].join('\n'));
}

export type ReconciledResult =
  'matched' | 'underpaid' | 'late_payment' | 'duplicate_payment' | 'no_order' | 'duplicate_suspect';

export interface ReconciledNotice {
  amount: number;
  orderCode: string | null;
  /** Nội dung chuyển khoản: người chuyển tự gõ, không tin được. */
  transferContent: string;
  result: ReconciledResult;
}

const RECONCILED_LABELS: Readonly<Record<ReconciledResult, string>> = {
  matched: 'Đã nhận đủ',
  underpaid: 'Chuyển thiếu',
  // Webhook lỡ nên tới lúc đối soát đơn thường đã hết hạn, dù người đặt có thể chuyển kịp.
  late_payment: 'Đơn đã hết hạn khi đối soát · cần hoàn',
  duplicate_payment: 'Chuyển trùng · cần hoàn',
  no_order: 'Không khớp đơn · gán tay',
  duplicate_suspect: '**Nghi trùng một giao dịch đã ghi · KHÔNG ghi, kiểm tra lại**',
};

/** `#com-admin`: các giao dịch webhook đã lỡ mà đối soát vừa xử lý. */
export function buildReconciledMessage(items: readonly ReconciledNotice[], appUrl: string): string {
  const lines = items.map((item) => {
    const order = item.orderCode ? ` · đơn ${escapeDiscordMarkdown(item.orderCode)}` : '';
    const content = inlineUntrustedText(item.transferContent, TRANSFER_CONTENT_LIMIT);
    return `• ${RECONCILED_LABELS[item.result]}: ${formatVnd(item.amount)}${order} · ${content}`;
  });
  return truncateMessage(
    [
      `🔎 **Đối soát SePay: ${items.length} giao dịch webhook chưa ghi nhận**`,
      ...lines,
      `👉 ${appUrl}/admin/orders`,
    ].join('\n'),
  );
}

export interface ForeignAccountAlertInput {
  /** Số giao dịch mang mã đơn có thật chuyển vào tài khoản khác. */
  count: number;
  /** Các tài khoản nhận (chỉ 4 số cuối khi hiện). */
  accountNos: readonly string[];
  shopAccountNo: string;
  appUrl: string;
}

/** `#com-admin`: có tiền mang mã đơn vào tài khoản khác Cài đặt (Cài đặt gõ sai số tài khoản?). */
export function buildForeignAccountAlert(input: ForeignAccountAlertInput): string {
  const accounts = [...new Set(input.accountNos.map(maskAccountNo))].join(', ');
  return [
    `⚠️ **Có ${input.count} khoản mang mã đơn chuyển vào tài khoản ${accounts}**, không phải tài khoản nhận tiền trong Cài đặt (${maskAccountNo(input.shopAccountNo)}).`,
    'Kiểm tra lại số tài khoản trong Cài đặt nhé: tiền vào tài khoản khác thì app không ghi nhận.',
    `👉 ${input.appUrl}/admin/settings`,
  ].join('\n');
}
