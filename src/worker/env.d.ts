// Biến môi trường chưa nằm trong `secrets.required` của wrangler.jsonc (thiếu thì deploy vẫn chạy).
// - Webhook Discord chưa bắt buộc (Baro sẽ tạo sau): thiếu thì Worker bỏ qua việc gửi tin (PLAN mục 13).
// - SEPAY_WEBHOOK_SECRET: thiếu thì webhook SePay trả 500 (từ chối, SePay gửi lại sau), không
//   bao giờ nhận tiền khi chưa xác thực được. Đặt bằng `wrangler secret put` khi cấu hình SePay.
// - SEPAY_API_TOKEN: token API của SePay cho cron đối soát (PLAN mục 12); thiếu thì cron bỏ qua
//   bước đối soát và ghi cảnh báo.
// - GOOGLE_SHEETS_SA_KEY (nguyên file JSON khoá service account) và GOOGLE_SHEETS_ID (id của Sheet):
//   sao lưu ra Google Sheet mỗi đêm (Phase 12); thiếu thì cron bỏ qua bước sao lưu và ghi cảnh báo.
// Khi đã đặt đủ: thêm tên vào `secrets.required`, rồi bỏ khai báo ở đây.
interface Env {
  DISCORD_WEBHOOK_PUBLIC?: string;
  DISCORD_WEBHOOK_ADMIN?: string;
  SEPAY_WEBHOOK_SECRET?: string;
  SEPAY_API_TOKEN?: string;
  GOOGLE_SHEETS_SA_KEY?: string;
  GOOGLE_SHEETS_ID?: string;
}
