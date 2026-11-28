import { formatVnd } from '@shared/money';
import { formatVnClock, formatVnDayLabel } from '@shared/time';

// Nội dung tin Discord (PLAN mục 13). Emoji chỉ dùng ở Discord, không dùng trên giao diện web.

/** Giới hạn độ dài trường `content` của Discord. */
export const DISCORD_CONTENT_LIMIT = 2000;
const MORE_ITEMS_LINE = '• … và còn nữa';
const MARKDOWN_CHARACTERS = /([\\*_~`|>])/g;

/** Tên món do admin gõ: thoát ký tự định dạng để Discord hiện đúng chữ. */
function escapeDiscordMarkdown(text: string): string {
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
