// Biến môi trường chưa nằm trong `secrets.required` của wrangler.jsonc.
// Webhook Discord chưa bắt buộc (Baro sẽ tạo sau): thiếu thì Worker bỏ qua việc gửi tin (PLAN mục 13).
// Khi có webhook: thêm tên vào `secrets.required`, đặt bằng `wrangler secret put`, rồi bỏ khai báo ở đây.
interface Env {
  DISCORD_WEBHOOK_PUBLIC?: string;
  DISCORD_WEBHOOK_ADMIN?: string;
}
