# CLAUDE.md — Cơm Trưa nhà mình

Web đặt cơm trưa nội bộ cho nhân viên Ticketbox (~10+ đơn/ngày). Chủ dự án: Baro.
Repo `com-trua` · Supabase project `com-trua` · Worker `com-trua` · app: https://com-trua.comnhaminh.workers.dev (một môi trường duy nhất).
**Đọc `docs/PLAN.md` trước khi làm bất cứ việc gì.** Làm lần lượt theo Phase ở mục 17 của PLAN.
**Sơ đồ kiến trúc vẽ theo code** (Archify): `docs/architecture/README.md` — hệ thống, luồng đặt và trả tiền, vòng đời đơn, cron, ERD. Xem ở đây trước khi lần code; PLAN lệch với code thì tin code. Đổi luồng chính hoặc schema thì vẽ lại theo README đó.

## Stack

- Một Cloudflare Worker: React SPA (Vite) + API Hono (`/api/*`) + cron `*/5 * * * *`.
- Supabase: Postgres + Auth Google (chỉ `@ticketbox.vn`) + Realtime.
- Thanh toán: VietQR Quick Link + SePay webhook (HMAC).
- UI: Tailwind v4 + một số component shadcn/ui, design "Mâm cơm Ninh Bình" (`docs/design/`).

## Lệnh

```bash
npm run dev          # Vite + Worker local (wrangler)
npm run build
npm run typecheck
npm run lint
npm test             # Vitest
npm run e2e          # Playwright
npx wrangler deploy  # thường không cần: push main là Workers Builds tự deploy
supabase start       # Supabase local (cần Docker)
supabase db reset    # apply migrations + seed vào DB local
```

## Quy tắc bắt buộc

1. **Không commit secret.** Secret Worker: `.dev.vars` (local), `wrangler secret put` (prod). Biến `VITE_*`: `.env.local`. Chỉ commit file `*.example`.
2. **Giá và mọi quy tắc nghiệp vụ nằm ở DB** (RPC trong `supabase/migrations`). FE chỉ gửi `menuItemId` + `qty`. Không viết lại logic giữ suất/tính tiền ở TypeScript.
3. **Ghi dữ liệu của người dùng đi qua Worker**, Worker gọi RPC bằng service role với `user_id` lấy từ JWT đã verify — không bao giờ lấy từ body.
4. **Migration đã apply thì không sửa.** Thay đổi schema → file mới `supabase/migrations/00N_ten.sql`. Function mới phải `revoke execute ... from public, anon, authenticated` rồi grant cho `service_role`. Từ migration 015, bảng và function mới **không** tự mở cho `anon`/`authenticated`: bảng mà app đọc qua API phải `enable row level security` + `grant select ... to authenticated` (thêm policy `<bảng>_company_only` restrictive như 015), cột admin ghi thẳng phải grant từng cột. Chạy `supabase/tests/20_security.sql` sau mỗi migration.
5. **Giờ Việt Nam** (`Asia/Ho_Chi_Minh`) cho mọi hiển thị và so sánh ngày; cron chạy UTC.
6. **Giao diện bám `docs/design/*.dc.html`**: đúng màu token, font, viền mực, bóng đổ khối, giọng văn miền Bắc thân mật. Không emoji trong giao diện web. Vùng bấm ≥ 44px, có `aria-label` cho nút chỉ có icon.
7. **Webhook SePay**: verify HMAC trên raw body trước khi parse; lỗi DB trả 5xx để SePay gửi lại; không rate limit webhook.
8. Lỗi gửi Discord không được làm hỏng luồng chính (`waitUntil` + try/catch, `allowed_mentions.parse = []`).

## Quy ước code

- TypeScript strict. Tên biến/hàm tiếng Anh; chữ hiển thị cho người dùng tiếng Việt; comment ngắn, tiếng Việt được.
- Schema zod và mã lỗi dùng chung đặt ở `src/shared/`. Response API: `{ data }` hoặc `{ error: { code } }`.
- Component trang trí (hoa văn, tranh, dấu triện) ở `src/client/components/brand/`, lấy SVG từ file design.
- Cuối mỗi Phase: typecheck + lint + test xanh → commit `feat(phase-N): ...` → đánh dấu checklist trong `docs/PLAN.md`.

## Khi chưa rõ

Ghi câu hỏi vào mục 20 của `docs/PLAN.md` và hỏi Baro. Không tự bịa số liệu, tên quán, số tài khoản; dùng placeholder dạng `[SỐ TÀI KHOẢN]`.
