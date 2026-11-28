// Gửi tin vào kênh Discord qua webhook (PLAN mục 13).
// Lỗi Discord không được làm hỏng luồng chính: không ném lỗi, chỉ ghi cảnh báo.
// URL webhook là secret: không bao giờ ghi ra log, kể cả khi nó nằm trong thông báo lỗi của fetch
// (VD URL dán thiếu "https://"), nên lỗi chỉ ghi tên loại lỗi.

export type DiscordOutcome = 'sent' | 'skipped' | 'failed';

function errorKind(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

export async function postToDiscord(
  webhookUrl: string | undefined,
  content: string,
): Promise<DiscordOutcome> {
  const url = webhookUrl?.trim();
  if (!url) {
    console.warn('Chưa cấu hình webhook Discord nên bỏ qua tin nhắn.');
    return 'skipped';
  }
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // parse: [] để không bao giờ lỡ tag @everyone hay ai đó.
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
    });
    if (!response.ok) {
      console.warn(`Discord từ chối tin nhắn (HTTP ${response.status}).`);
      return 'failed';
    }
    return 'sent';
  } catch (error) {
    console.warn(`Không gửi được tin Discord (${errorKind(error)}).`);
    return 'failed';
  }
}
