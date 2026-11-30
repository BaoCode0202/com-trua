# Cơm Trưa nhà mình — Kế hoạch xây dựng (v1)

> Tài liệu khởi động cho Claude Code. Đọc hết một lượt trước khi code, sau đó làm **lần lượt từng Phase** ở mục 17.
> Mọi quyết định nghiệp vụ dưới đây **đã chốt** với chủ dự án (Baro). Gặp chỗ chưa rõ: ghi vào mục 20 "Câu hỏi mở" và hỏi lại, **không tự bịa**.

## Mục lục

1. [Bối cảnh & mục tiêu](#1-bối-cảnh--mục-tiêu)
2. [Quyết định đã chốt](#2-quyết-định-đã-chốt)
3. [User stories](#3-user-stories)
4. [Tech stack](#4-tech-stack)
5. [Kiến trúc](#5-kiến-trúc)
6. [Cấu trúc repo](#6-cấu-trúc-repo)
7. [Biến môi trường & secrets](#7-biến-môi-trường--secrets)
8. [Database](#8-database)
9. [Đăng nhập & phân quyền](#9-đăng-nhập--phân-quyền)
10. [API của Worker](#10-api-của-worker)
11. [Thanh toán (VietQR + SePay)](#11-thanh-toán-vietqr--sepay)
12. [Cron](#12-cron)
13. [Thông báo Discord](#13-thông-báo-discord)
14. [Design system "Mâm cơm Ninh Bình"](#14-design-system-mâm-cơm-ninh-bình)
15. [Đặc tả màn hình](#15-đặc-tả-màn-hình)
16. [Bảo mật](#16-bảo-mật)
17. [Lộ trình theo Phase](#17-lộ-trình-theo-phase)
18. [Kiểm thử](#18-kiểm-thử)
19. [Vận hành & chi phí](#19-vận-hành--chi-phí)
20. [Câu hỏi mở](#20-câu-hỏi-mở)

---

## 1. Bối cảnh & mục tiêu

**Vấn đề.** Đồng nghiệp ở Ticketbox (khoảng 10+ người/ngày) đặt cơm trưa từ một quán bên ngoài. Hiện gom đơn, thu tiền, đối soát bằng tay. Baro làm trung gian: nhận menu từ quán, gom đơn, thu tiền, chốt đơn gửi quán.

**Mục tiêu v1**

- Mọi người chọn món và **thanh toán QR trong dưới 1 phút**, tiền về thì hệ thống **tự xác nhận** (không cần Baro kiểm tra tay).
- Baro lên menu mỗi ngày trong **dưới 3 phút** (copy menu hôm trước, sửa giá, bấm Publish).
- Lúc 10:00 hệ thống **tự chốt** và đưa sẵn bảng tổng hợp để gửi quán.
- Chi phí hạ tầng **0đ** (chỉ trả phí SePay khi vượt gói free, và domain nếu mua).

**Ngoài phạm vi v1 (Non-goals)**

| Không làm | Lý do |
|---|---|
| Ví / nạp tiền trước | Đã chọn trả QR từng đơn (phương án A) |
| Nhiều quán, nhiều chi nhánh (multi-tenant) | Chỉ một quán, quy mô nhỏ |
| Tag từng người trên Discord, nhắn riêng | Chỉ thông báo chung cho cả kênh |
| Ảnh món thật | Dùng ô hoa văn chiếu cói + minh họa bát men lam |
| Tuỳ chọn món (size, topping, món thêm) | Menu chỉ có món + giá cố định |
| Phí ship | Không tính (quán giao một lần tới văn phòng) |

---

## 2. Quyết định đã chốt

### 2.1 Tên & tài nguyên (một môi trường duy nhất)

| Tài nguyên | Tên |
|---|---|
| GitHub repo (private) | `com-trua` |
| Supabase project | `com-trua` (region Singapore) |
| Cloudflare Worker | `com-trua` |
| Subdomain `workers.dev` của tài khoản Cloudflare | `comnhaminh` |
| Địa chỉ app | `https://com-trua.comnhaminh.workers.dev` |
| Tên app (màn đăng nhập Google, bot Discord) | `Cơm Trưa nhà mình` |
| Kênh Discord | `#com-trua` (chung), `#com-admin` (Baro), `#com-test` (chỉ dùng lúc phát triển) |

Không đưa chữ "ticketbox" vào tên repo, domain hay tên app (dự án cá nhân, tránh hiểu nhầm là công cụ chính thức).

### 2.2 Nghiệp vụ

| Hạng mục | Quyết định |
|---|---|
| Người dùng | Đăng nhập Google, **chỉ tài khoản `@ticketbox.vn`** |
| Mô hình | Baro làm trung gian; quán ngoài nấu và giao; quán **không** dùng hệ thống |
| Menu | Theo ngày. Mỗi ngày khoảng 10 món, chỉ có tên + giá (giá riêng từng ngày), số suất là tuỳ chọn, bật/tắt từng món |
| Mở / chốt | Mở **ngay khi admin Publish**; chốt **10:00** (giờ VN) |
| Đặt món | Đặt nhiều suất, **đặt hộ được** (ô ghi chú). Tối đa **10 suất/đơn**, **5 đơn/người/ngày**, **1 đơn chờ thanh toán/người** |
| Thanh toán | **QR từng đơn** (VietQR), tiền vào **tài khoản ngân hàng riêng**, **SePay** webhook xác nhận tự động |
| Hạn thanh toán | 15 phút **hoặc** tới 10:00, cái nào tới trước |
| Hủy | Người dùng hủy **trước 10:00**; nếu đã trả tiền thì nhập tài khoản nhận hoàn, **Baro chuyển khoản hoàn tay**. Admin hủy được bất kỳ lúc nào |
| Giao nhận | Quán giao **một lần tới văn phòng** (không cần địa chỉ từng người). Cơm tới **đúng 12:00**, cố định mỗi ngày (lưu ở `settings.delivery_time`). **Không hiển thị tên quán** trên trang |
| Phí | Không phí ship. **Phí dịch vụ cố định mỗi đơn** để bù phí SePay: admin cấu hình trong Cài đặt, mặc định **0đ** (chưa thu). Phí được chụp lại vào đơn lúc đặt. **Phí không được hoàn** khi người đặt tự hủy hoặc khi đơn chuyển thiếu rồi hết hạn: chỉ hoàn số đã trả trừ phí (đã trả không quá phí thì không hoàn gì). **Admin hủy** (VD quán báo hết món) thì hoàn **cả phí**. Tiền về muộn, chuyển trùng, chuyển thừa: hoàn đủ số đó (migration 006) |
| Thông báo | Discord webhook: `#com-trua` (chung) và `#com-admin` (riêng Baro). Không tag người |
| Hosting | Cloudflare Workers (free), địa chỉ `*.workers.dev`, GitHub private + Workers Builds |
| Database | Supabase (free, region Singapore) |
| Giao diện | Hướng **"Mâm cơm Ninh Bình"**: thân mật, vui vẻ, miền Bắc (mục 14) |
| Chống DevTools | Có, chỉ ở production, phát hiện thì chuyển sang `https://thuvienphapluat.vn/`, có key bypass |

---

## 3. User stories

**Người đặt cơm (đồng nghiệp)**

- Là người đặt cơm, tôi muốn đăng nhập bằng email công ty để không phải tạo tài khoản mới.
- Là người đặt cơm, tôi muốn thấy mâm cơm hôm nay, giá và số suất còn lại để chọn nhanh.
- Là người đặt cơm, tôi muốn đặt thêm suất cho đồng nghiệp và ghi chú đặt hộ ai.
- Là người đặt cơm, tôi muốn quét QR và được xác nhận tự động để khỏi phải nhắn ai.
- Là người đặt cơm, tôi muốn hủy đơn trước 10:00 và nhận lại tiền nếu đổi ý.
- Là người đặt cơm, tôi muốn được báo khi món hết, khi sắp chốt, khi cơm tới.

**Admin (Baro)**

- Là admin, tôi muốn copy menu hôm trước, sửa giá, bấm Publish là cả kênh Discord biết.
- Là admin, tôi muốn có bảng tổng hợp số suất theo món lúc 10:00 để gửi quán.
- Là admin, tôi muốn danh sách phát cơm theo người đặt.
- Là admin, tôi muốn danh sách cần hoàn tiền kèm QR để quét chuyển cho nhanh.
- Là admin, tôi muốn gán tay giao dịch chuyển sai nội dung vào đúng đơn.

---

## 4. Tech stack

> Dùng **bản stable mới nhất** tại thời điểm setup và **pin version** trong `package.json`.

**Frontend**

| Công nghệ | Dùng cho |
|---|---|
| Vite + React + TypeScript (strict) | Khung chính |
| Tailwind CSS v4 | Style, theme bằng CSS variables (`@theme`) |
| shadcn/ui (chỉ lấy: `sheet`, `dialog`, `alert-dialog`, `sonner`, `tabs`, `switch`, `table`) | Component có tương tác. Phần hiển thị (thẻ món, nút, chip) **tự viết** theo design |
| React Router | Routing |
| TanStack Query | Gọi API, cache, polling |
| Zustand (persist) | Giỏ hàng ("Mâm của bạn") |
| React Hook Form + zod | Form |
| `@supabase/supabase-js` | Auth Google, đọc dữ liệu (RLS), Realtime |
| `disable-devtool` | Chống DevTools (production) |
| `lucide-react` | Icon (đi kèm shadcn) |
| `@fontsource/*` | Tự host font: Baloo 2, Be Vietnam Pro, Patrick Hand (subset vietnamese) |

**Backend (Cloudflare Worker)**

| Công nghệ | Dùng cho |
|---|---|
| Hono | Router, middleware |
| zod + `@hono/zod-validator` | Validate request, schema dùng chung với FE (`src/shared`) |
| `@supabase/supabase-js` (secret key) | Verify JWT người dùng, gọi RPC |
| Web Crypto | Verify HMAC webhook SePay |
| Workers Rate Limiting binding | Rate limit theo email |
| Cron Trigger | Một lịch duy nhất `*/5 * * * *` |

**Infra:** Cloudflare Workers + Workers Builds, Supabase, GitHub (repo private + Actions để backup), Google Cloud (chỉ OAuth client), Discord webhook, SePay, VietQR Quick Link.

**Dev tools:** Node.js LTS, `wrangler`, `@cloudflare/vite-plugin`, Supabase CLI, Vitest, Playwright, ESLint + Prettier.

---

## 5. Kiến trúc

```
Trình duyệt ──► Cloudflare Worker (1 Worker)
                 ├─ Static assets: React SPA        (không tốn quota)
                 ├─ /api/*  : Hono                   ──► Supabase RPC (secret key)
                 ├─ /api/webhooks/sepay (HMAC)       ──► RPC apply_bank_transaction
                 └─ scheduled() mỗi 5 phút           ──► RPC cron + SePay API đối soát
Trình duyệt ──► Supabase trực tiếp: đọc menu/đơn của mình (RLS), Realtime, cập nhật TK nhận hoàn
Worker ──► Discord webhooks (#com-trua, #com-admin)
Ngân hàng ──► SePay ──► webhook
```

**Nguyên tắc**

- **Xem mâm cơm không cần đăng nhập** (anon đọc được menu đã publish, món, và vài cột công khai của `settings` — migration 004). Chỉ khi bấm "Đặt cơm thôi!" mới bắt đăng nhập (mục 9).
- Trình duyệt **chỉ đọc** từ Supabase (có RLS). **Mọi thao tác ghi** của người dùng (đặt, hủy) đi qua Worker, Worker gọi RPC bằng service role. Ngoại lệ duy nhất: người dùng tự sửa 3 cột thông tin nhận hoàn trong `profiles` (đã giới hạn bằng column grant).
- Admin sửa món, menu, cài đặt **trực tiếp** qua supabase-js (RLS kiểm tra `is_admin()`). Các thao tác admin có hiệu ứng phụ (Publish, chốt sớm, "Cơm đã tới", hủy đơn, gán giao dịch) đi qua Worker.
- **Giá luôn tính ở DB.** FE chỉ gửi `{menuItemId, qty}`.
- **Mọi mốc ngày giờ theo giờ Việt Nam** (`Asia/Ho_Chi_Minh`). Cron của Cloudflare chạy theo UTC.

---

## 6. Cấu trúc repo

```
com-trua/
├─ CLAUDE.md
├─ docs/
│  ├─ PLAN.md                    ← file này
│  └─ design/                    ← mockup tham chiếu (.dc.html), xem docs/design/README.md
├─ supabase/
│  ├─ migrations/                ← 001_init.sql, 002_dish_tag.sql, 003_service_fee.sql, ...
│  ├─ seed.sql                   ← dữ liệu mẫu cho dev
│  └─ tests/                     ← kịch bản kiểm thử DB
├─ src/
│  ├─ client/                    ← React SPA
│  │  ├─ main.tsx, App.tsx, routes/
│  │  ├─ pages/                  ← Login, Menu, Payment, Success, MyOrders, admin/*
│  │  ├─ components/
│  │  │  ├─ ui/                  ← shadcn (đã chỉnh theme)
│  │  │  ├─ brand/               ← DoPaperBg, CoiPattern, SongNuoc, BatMenLam, TranhTrangAn, ThuyenCom, Seal...
│  │  │  └─ ...                  ← DishCard, Stepper, TrayPanel, CountdownSeal, StatusCard...
│  │  ├─ lib/                    ← supabase.ts, api.ts, vietqr.ts, time.ts, errors.ts, devtools-guard.ts
│  │  ├─ stores/                 ← cart.ts (Zustand)
│  │  └─ styles/                 ← index.css (Tailwind + tokens)
│  ├─ worker/
│  │  ├─ index.ts                ← export { fetch, scheduled }
│  │  ├─ routes/                 ← orders.ts, admin.ts, webhooks.ts, health.ts
│  │  ├─ middleware/             ← auth.ts, admin.ts, rateLimit.ts
│  │  ├─ services/               ← supabase.ts, discord.ts, sepay.ts, cron.ts
│  │  └─ lib/                    ← hmac.ts, time.ts, errors.ts
│  └─ shared/                    ← zod schemas, types, error codes, constants
├─ e2e/                          ← Playwright
├─ .github/workflows/db-backup.yml
├─ wrangler.jsonc
├─ vite.config.ts
└─ .dev.vars.example             ← mẫu secret cho local (KHÔNG commit .dev.vars)
```

---

## 7. Biến môi trường & secrets

| Tên | Loại | Đặt ở đâu | Dùng cho |
|---|---|---|---|
| `VITE_SUPABASE_URL` | build var | Workers Builds › Build variables; local `.env.local` | FE |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | build var | như trên | FE |
| `VITE_DDT_MD5` | build var | như trên | md5 của key bypass devtools guard. Để trống thì chống DevTools **tắt** (không tự khoá chính mình) |
| `SUPABASE_URL` | var | `wrangler.jsonc` › `vars` | Worker |
| `APP_URL` | var | `wrangler.jsonc` › `vars` | Link trong tin Discord |
| ~~`SHOP_ACCOUNT_NO`~~ | — | **Bỏ ở Phase 6** | Webhook so `accountNumber` với `settings.bank_account_no` (trang Cài đặt), để số tài khoản chỉ nằm một nơi (Baro chốt 28/11/2026) |
| `SUPABASE_SECRET_KEY` | **secret** | `wrangler secret put` | Worker gọi RPC |
| `SEPAY_WEBHOOK_SECRET` | **secret** | `wrangler secret put` | Verify HMAC. Chưa đặt thì webhook trả 500 (từ chối); đặt xong thì thêm vào `secrets.required` |
| `SEPAY_API_TOKEN` | **secret** | `wrangler secret put` | Cron đối soát |
| `DISCORD_WEBHOOK_PUBLIC` | **secret** | `wrangler secret put` | `#com-trua` |
| `DISCORD_WEBHOOK_ADMIN` | **secret** | `wrangler secret put` | `#com-admin` |
| `SUPABASE_DB_URL` | GitHub secret | Repo › Settings › Secrets | Backup |
| `BACKUP_PASSPHRASE` | GitHub secret | như trên | Mã hoá file backup |

- Biến `VITE_*` được Vite nhúng vào bundle **lúc build**, nên phải khai báo ở mục Build của Workers Builds, không phải biến runtime.
- Local: `.dev.vars` (secret của Worker) và `.env.local` (biến `VITE_*`), cả hai nằm trong `.gitignore`. Commit `.dev.vars.example` với giá trị giả.

---

## 8. Database

**Nguồn sự thật:** `supabase/migrations/001_init.sql` (đã test các kịch bản, xem `supabase/tests/`), `002_dish_tag.sql` (nhãn món) `003_service_fee.sql` (phí dịch vụ mỗi đơn), `004_public_menu.sql` (khách chưa đăng nhập xem được mâm; khi đọc `settings` bằng anon phải select đúng các cột công khai), `005_anon_hardening.sql` (khách chỉ thấy menu từ hôm nay trở đi; bảng tạo mới không tự mở quyền cho anon, cần mở thì grant rõ trong migration) và `006_keep_service_fee.sql` (không hoàn phí dịch vụ khi người đặt tự hủy hoặc chuyển thiếu rồi hết hạn; admin hủy thì hoàn cả phí; phần chuyển thừa chỉ hoàn một lần), `007_admin_menu.sql` (RPC `publish_menu`, `close_menu_early`) và `008_admin_guards.sql` (admin ghi trực tiếp chỉ được các cột trang admin cần; ngày đã qua và menu đã chốt chỉ xem; chỉ xoá được menu nháp; giới hạn của trang Cài đặt bằng CHECK; publish đòi quán đang mở nhận đơn và có món còn bán; trigger chặn tạo đơn cho menu đã chốt). **Không sửa migration đã apply**; thay đổi mới thì tạo file `00N_*.sql`.

### 8.1 Bảng

| Bảng | Vai trò |
|---|---|
| `profiles` | Tạo tự động khi login lần đầu (trigger chặn email ngoài `@ticketbox.vn`). Có `role` (user/admin) và 3 cột nhận hoàn tiền |
| `settings` | Đúng 1 dòng: `is_open`, `cutoff_time` (10:00), `payment_window` (15'), `max_qty_per_order` (10), `max_orders_per_day` (5), nơi giao, giờ giao, tài khoản nhận tiền (`bank_code` = **mã BIN**), `service_fee` (phí dịch vụ mỗi đơn, mặc định 0) |
| `dishes` | Thư viện món: tên, giá mặc định, `tag` (tuỳ chọn, VD "Đặc sản Ninh Bình"), `is_archived` |
| `daily_menus` | Một menu/ngày: `draft → published → closed`, `closes_at` (tự tính = ngày + giờ chốt theo giờ VN), `delivered_at` |
| `daily_menu_items` | Món trong ngày: `price` riêng, `quota` (null = không giới hạn), `taken`, `is_available`, `sort` |
| `orders` | Mã CK `code` (`CM` + 6 ký tự), `status` (`pending_payment/paid/expired/cancelled`), `total` (= tiền món + phí), `service_fee` (phí chụp lúc đặt), `paid_amount`, `note`, `idempotency_key`, `payment_expires_at` |
| `order_items` | Snapshot tên + giá lúc đặt |
| `bank_transactions` | Mỗi giao dịch SePay (khoá chính `sepay_id`), `match_status`, `raw` payload |
| `refunds` | Yêu cầu hoàn tiền, snapshot thông tin nhận, `status` pending/done |
| view `menu_item_summary` | Tổng suất theo món (đơn đã trả), cho tab "Gửi quán" |

### 8.2 RPC (chỉ `service_role` gọi được, trừ `is_admin`)

| Function | Gọi từ | Việc |
|---|---|---|
| `create_order(p_user_id, p_menu_id, p_items, p_note, p_idem)` | `POST /api/orders` | Kiểm tra quán mở / menu mở / giới hạn, giữ suất (atomic), tính tiền món + cộng `service_fee`, sinh mã, đặt hạn trả |
| `cancel_order(p_user_id, p_order_id)` | `POST /api/orders/:id/cancel` | Chỉ trước giờ chốt; hoàn số đã trả **trừ phí dịch vụ**; còn tiền phải hoàn mà chưa có TK nhận hoàn → `NEED_REFUND_ACCOUNT` |
| `admin_cancel_order(p_order_id, p_note)` | `POST /api/admin/orders/:id/cancel` | Hủy bất kỳ lúc nào, sinh refund nếu đã trả |
| `apply_bank_transaction(p jsonb)` | webhook + cron đối soát | Idempotent theo `id`, khớp mã đơn, xử lý thiếu/thừa/trùng/muộn |
| `admin_assign_transaction(p_sepay_id, p_order_code)` | `POST /api/admin/transactions/:id/assign` | Gán giao dịch `no_order` vào đơn |
| `expire_overdue_orders()` | cron | Đơn quá hạn → `expired`, trả suất, hoàn phần đã chuyển thiếu **trừ phí dịch vụ** |
| `close_due_menus()` | cron | Menu tới giờ chốt → `closed`, trả về các menu vừa đóng |
| `publish_menu(p_menu_id)` | `POST /api/admin/menus/:id/publish` | Chỉ menu nháp, chưa qua giờ chốt, quán đang mở nhận đơn, có ít nhất một món đang bật và còn suất |
| `close_menu_early(p_menu_id)` | `POST /api/admin/menus/:id/close` | Chỉ menu đang mở: giờ chốt về bây giờ, các đơn đang chờ trong menu đó hết hạn luôn (gọi `expire_overdue_orders()`); trạng thái `closed` và tin Discord vẫn do cron |

**Mã lỗi RPC** (raise exception): `SHOP_CLOSED`, `MENU_NOT_OPEN`, `INVALID_QTY`, `TOO_MANY_ORDERS`, `HAS_PENDING_ORDER`, `SOLD_OUT:<menu_item_id>`, `NOT_CANCELLABLE`, `NEED_REFUND_ACCOUNT`, `TX_NOT_ASSIGNABLE`, `ORDER_NOT_FOUND`.

### 8.3 Lưu ý khi làm việc với DB

- Supabase **tự cấp quyền gọi** function mới cho `anon`/`authenticated`. Mỗi function mới phải `revoke execute ... from public, anon, authenticated` rồi `grant ... to service_role`.
- Bật Realtime cho `orders` đã có trong migration (admin xem đơn mới, trang thanh toán chờ tiền về).
- Đặt admin bằng tay một lần: `update profiles set role = 'admin' where email = '<email Baro>';`
- Ô hoa văn chiếu cói và màu "topping" trên minh họa bát cơm **không lưu DB**: suy ra từ `dish_id` (`variant = ['red','green','blue'][id % 3]`, topping lấy từ bảng 10 màu theo `id % 10`, xem mục 14.4).
- `seed.sql`: tạo ~12 món mẫu (đúng tên miền Bắc trong design), 1 menu `draft` cho ngày mai, settings có tài khoản giả.

---

## 9. Đăng nhập & phân quyền

1. Supabase Auth bật **Google provider**. Tạo OAuth client ở Google Cloud (chỉ scope `openid email profile`).
2. **Không có trang đăng nhập riêng.** Ai cũng vào xem mâm được; khi cần đăng nhập (bấm "Đặt cơm thôi!", bấm nút "Đăng nhập" ở header, hoặc mở thẳng route cần đăng nhập) thì mở **modal đăng nhập** (desktop) / **sheet** (mobile) — mục 15.1.
3. Bấm "Tiếp tục với Google" → lưu ý định vào `sessionStorage` (`{ returnTo, resumeCheckout: true|false }`) rồi gọi `signInWithOAuth({ provider: 'google', options: { queryParams: { hd: 'ticketbox.vn', prompt: 'select_account' }, redirectTo: APP_URL + '/auth/callback' } })`. `hd` chỉ là gợi ý giao diện. Giỏ hàng nằm trong Zustand persist nên **không mất** khi bị chuyển sang Google rồi quay lại.
4. `/auth/callback`: hiện màn chờ biến thể "Đang xác nhận đăng nhập…" (design `TaiTrang`), đợi session, rồi về `returnTo`. Nếu `resumeCheckout` thì **tự gửi đặt đơn luôn** với giỏ hiện tại (vẫn qua idempotency key), không bắt bấm lại.
5. **Chặn thật** nằm ở trigger `handle_new_user` (từ chối email ngoài domain). FE bắt lỗi (Supabase trả lỗi về URL callback) → mở lại modal ở trạng thái "Sai tài khoản".
6. Worker middleware `auth`: đọc `Authorization: Bearer <access_token>`, gọi `supabase.auth.getUser(token)`, gắn `userId`, `email` vào context. **Không bao giờ** lấy `user_id` từ body.
7. Middleware `admin`: đọc `profiles.role` của user, khác `admin` → 403.
8. FE: `/` công khai. `/orders/*`, `/my-orders` cần đăng nhập → chưa đăng nhập thì về `/` và mở modal (kèm `returnTo`). `/admin/*` cần role admin (đọc từ `profiles`), không đủ quyền thì về `/`.

> **Rủi ro:** admin Google Workspace của công ty có thể chặn app OAuth bên ngoài. Phase 2 phải test login thật bằng 2 tài khoản trước khi làm tiếp.

---

## 10. API của Worker

Quy ước: thành công `{ "data": ... }`; lỗi `{ "error": { "code": "...", "message"?: "...", "details"?: { ... } } }` với HTTP status phù hợp (lỗi nghiệp vụ 409, body sai 400, quá giới hạn 429). `details` hiện chỉ có `menuItemId` của lỗi `SOLD_OUT`. Tất cả route `/api/*` trừ `health` và `webhooks` cần đăng nhập.

| Method & path | Quyền | Body (zod) | Kết quả |
|---|---|---|---|
| `GET /api/health` | công khai | — | `{ ok: true }` |
| `POST /api/orders` | user | `{ menuId: number, items: [{ menuItemId: number, qty: int 1–50 }] (1–50 dòng), note?: string ≤200, idempotencyKey: uuid }` | `{ id, code, status, total, paymentExpiresAt }` của đơn vừa tạo (hoặc đơn cũ nếu trùng key). Lỗi 409: `SHOP_CLOSED`, `MENU_NOT_OPEN`, `INVALID_QTY`, `TOO_MANY_ORDERS`, `HAS_PENDING_ORDER`, `SOLD_OUT` (+ `details.menuItemId`) |
| `POST /api/orders/:id/cancel` | user (chủ đơn) | — | đơn sau khi hủy. Lỗi 409: `NOT_CANCELLABLE`, `NEED_REFUND_ACCOUNT`. Làm sớm ở Phase 5 cho nút "Hủy đơn cũ"; form tài khoản nhận hoàn làm ở Phase 7 |
| `POST /api/webhooks/sepay` | HMAC | payload SePay | `{ success: true }` |
| `POST /api/admin/menus/:id/publish` | admin | — | menu; gửi Discord "mâm đã mở" (chưa có webhook thì bỏ qua). Lỗi 409: `MENU_NOT_DRAFT`, `MENU_PAST_CUTOFF`, `MENU_SHOP_CLOSED`, `MENU_EMPTY`; 404: `MENU_NOT_FOUND` |
| `POST /api/admin/menus/:id/close` | admin | — | chốt sớm (`closes_at = now()`, cắt hạn trả tiền của đơn đang chờ), cron sẽ xử lý như chốt thường. Lỗi 409: `MENU_NOT_OPEN` |
| `POST /api/admin/menus/:id/delivered` | admin | — | đặt `delivered_at`; gửi Discord "cơm tới rồi". Lỗi 409: `MENU_NOT_TODAY` (chỉ mâm hôm nay), `MENU_NOT_CLOSED` (menu nháp hoặc chưa tới giờ chốt), `MENU_ALREADY_DELIVERED`; 404: `MENU_NOT_FOUND` |
| `POST /api/admin/orders/:id/cancel` | admin | `{ note?: string ≤200 }` (người đặt đọc được lý do) | đơn sau khi hủy (đơn đã trả → dòng hoàn cả phí). Lỗi 409: `NOT_CANCELLABLE`; 404: `ORDER_NOT_FOUND`; body JSON hỏng → 400 |
| `POST /api/admin/orders/:id/swap` | admin | `{ orderItemId, qty, toMenuItemId? \| toDishId?, note? ≤200 }`, đúng một món thay (Phase 11) | đơn sau khi đổi, tiền giữ nguyên. Lỗi 404: `ORDER_NOT_FOUND`, `ORDER_ITEM_NOT_FOUND`, `SWAP_TARGET_NOT_FOUND`; 409: `ORDER_NOT_SWAPPABLE`, `SWAP_SAME_DISH`, `INVALID_QTY`, `MENU_ALREADY_DELIVERED` |
| `POST /api/admin/transactions/:sepayId/assign` | admin | `{ orderCode: string }` (CM + 6 ký tự, gõ thường cũng được) | `{ result: 'matched' \| 'underpaid' \| 'late_payment' \| 'duplicate_payment' }`. Lỗi 409: `TX_NOT_ASSIGNABLE`; 404: `ORDER_NOT_FOUND` |
| `POST /api/admin/transactions/:sepayId/refund` | admin | `{ bankBin, accountNo, accountName, note? }` (cùng quy tắc tài khoản nhận hoàn) | dòng hoàn `manual` cho giao dịch chưa khớp; giao dịch thành `refund_requested`. Lỗi 409: `TX_NOT_ASSIGNABLE` |
| `POST /api/admin/transactions/:sepayId/ignore` | admin | `{ note: string 1–200 }` | bỏ qua giao dịch không cần gán, không cần hoàn (`match_status = 'ignored'`, lý do ở `admin_note`). Lỗi 409: `TX_NOT_ASSIGNABLE`, `NOTE_REQUIRED` |
| `POST /api/admin/refunds/:id/done` | admin | — | `{ id, status: 'done', doneAt }`. Lỗi 409: `REFUND_ALREADY_DONE`; 404: `REFUND_NOT_FOUND` |

`:sepayId` nhận cả số âm (giao dịch giả lập của `scripts/sepay-simulate.mjs`).

**Đọc dữ liệu (không qua Worker, dùng supabase-js + RLS):** menu đang mở, đơn của mình, trạng thái đơn (Realtime), profile; admin đọc tất cả.

**Rate limit** (Workers Rate Limiting binding, key = email): `ORDER_LIMITER` 5 req/60s cho tạo và hủy đơn; `API_LIMITER` 60 req/60s cho phần còn lại; quá → 429 `RATE_LIMITED`. **Không** rate limit webhook.

**Ánh xạ lỗi → giao diện** (đặt trong `src/shared/errors.ts`):

| Code | Hiển thị |
|---|---|
| `SHOP_CLOSED` | Toast: "Hôm nay quán nghỉ rồi, hẹn bạn hôm khác nhé!" |
| `MENU_NOT_OPEN` | Toast: "Mâm đã chốt rồi, hẹn mai nhé!" |
| `INVALID_QTY` | Toast: "Mỗi đơn tối đa 10 suất thôi nhé." (số lấy từ Cài đặt) |
| `TOO_MANY_ORDERS` | Toast: "Hôm nay bạn đặt đủ 5 đơn rồi." (số lấy từ Cài đặt) |
| `HAS_PENDING_ORDER` | Dialog "Bạn còn một đơn chưa thanh toán" |
| `SOLD_OUT` (+ `details.menuItemId`; DB báo `SOLD_OUT:<id>`) | Dialog "Ối! <món> vừa hết suất", tự bỏ món khỏi mâm, hiện tổng mới |
| `NOT_CANCELLABLE` | Toast: "Đơn này không hủy được nữa rồi." |
| `NEED_REFUND_ACCOUNT` | Mở dialog nhập tài khoản nhận hoàn |
| `RATE_LIMITED` | Toast: "Từ từ thôi, thử lại sau ít giây nhé." |
| lỗi mạng | Toast "Mất kết nối mạng" + nút "Thử lại" |

**Tạo đơn — cách dùng idempotency:** FE sinh `idempotencyKey` (uuid) **mỗi lần mở bước đặt**, giữ nguyên khi bấm lại hoặc retry; đặt thành công thì xoá giỏ và tạo key mới. Nút "Đặt cơm thôi!" disable trong lúc gửi.

---

## 11. Thanh toán (VietQR + SePay)

### 11.1 Ảnh QR

Dùng **VietQR Quick Link** (miễn phí, không cần key):

```ts
// src/client/lib/vietqr.ts
export function vietQrUrl(o: { bankBin: string; accountNo: string; accountName: string;
  amount: number; content: string; template?: 'compact' | 'compact2' | 'qr_only' | 'print' }) {
  const q = `amount=${o.amount}&addInfo=${encodeURIComponent(o.content)}&accountName=${encodeURIComponent(o.accountName)}`;
  return `https://img.vietqr.io/image/${o.bankBin}-${o.accountNo}-${o.template ?? 'compact2'}.png?${q}`;
}
```

- Số tiền trên QR = `total - paid_amount` (chuyển thiếu thì QR tự đổi sang số còn thiếu).
- Nội dung = `orders.code`. Luôn hiện thêm thông tin chuyển khoản dạng chữ có nút "Chép", phòng ảnh QR không tải được.
- Dùng lại hàm này cho **QR hoàn tiền** ở admin (TK người nhận, nội dung `HOAN <code>`).
- **Kiểm tra luật riêng của ngân hàng** mở tài khoản: VD VietinBank cá nhân yêu cầu nội dung chứa `SEVQR`, OCB dùng tài khoản ảo (VA). Nếu gặp, sửa phần ghép nội dung **và** regex tách mã trong `apply_bank_transaction`.

### 11.2 Webhook SePay

Cấu hình trên my.sepay.vn: chỉ nhận **tiền vào**, xác thực **HMAC-SHA256**, khai báo cấu trúc mã thanh toán tiền tố `CM`, **không** bật bỏ qua giao dịch không có mã.

SePay ký bằng chuỗi `{timestamp}.{raw_body}`, gửi header `X-SePay-Signature: sha256=<hex>` và `X-SePay-Timestamp` (giây). Từ chối timestamp lệch quá 300 giây. Trả HTTP 200 `{"success": true}` khi xử lý xong; lỗi DB thì trả 5xx để SePay gửi lại.

```ts
// src/worker/routes/webhooks.ts (rút gọn)
app.post('/api/webhooks/sepay', async (c) => {
  const raw = await c.req.text();                      // raw body, chưa parse
  const ts = Number(c.req.header('x-sepay-timestamp') ?? 0);
  const sig = c.req.header('x-sepay-signature') ?? '';
  if (Math.abs(Date.now() / 1000 - ts) > 300) return c.json({ success: false }, 401);
  if (!(await verifyHmac(c.env.SEPAY_WEBHOOK_SECRET, `${ts}.${raw}`, sig))) return c.json({ success: false }, 401);

  const p = JSON.parse(raw);
  // Số tài khoản nhận tiền đọc từ settings.bank_account_no (trang Cài đặt), không dùng biến môi trường.
  const shopAccountNo = await readShopAccountNo(c.env);
  if (p.transferType !== 'in' || p.accountNumber !== shopAccountNo) return c.json({ success: true });

  const { data: result, error } = await adminDb(c.env).rpc('apply_bank_transaction', { p });
  if (error) return c.json({ success: false }, 500);
  if (result !== 'duplicate') c.executionCtx.waitUntil(notifyAdminPayment(c.env, p, result));
  return c.json({ success: true });
});

// src/worker/lib/hmac.ts
export async function verifyHmac(secret: string, message: string, signature: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
  const expected = 'sha256=' + [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}
```

Payload SePay có các trường: `id`, `gateway`, `transactionDate` (giờ VN, không kèm múi giờ), `accountNumber`, `subAccount`, `code`, `content`, `transferType`, `transferAmount`, `accumulated`, `referenceCode`, `description`.

**Kết quả `apply_bank_transaction`:** `matched`, `underpaid`, `late_payment`, `duplicate_payment`, `no_order`, `duplicate`. Các ca cần hoàn tiền tự sinh dòng trong `refunds`.

**Đã làm ở Phase 6** (`src/worker/routes/webhooks.ts`, đối chiếu developer.sepay.vn ngày 28/11/2026):

- SePay chỉ coi là thành công khi nhận **200/201 kèm đúng `{"success": true}`**; chỉ gửi lại khi lỗi 5xx nếu webhook bật **"Tự động gửi lại khi server trả lỗi"** (tối đa 7 lần trong ~33 phút). Lỗi database và lúc chưa điền tài khoản trong Cài đặt đều trả 5xx để SePay gửi lại.
- Thứ tự kiểm tra: thiếu `SEPAY_WEBHOOK_SECRET` hoặc ngắn hơn 16 ký tự → 500 (từ chối, không bỏ qua) · body > 64 KB → 413 (kiểm tra `Content-Length` rồi đọc luồng có giới hạn, không nạp cả body lớn) · timestamp lệch > **1 giờ** → 401 (chưa rõ SePay có ký lại khi gửi lại không; database đã chống ghi trùng theo `id` nên gửi lại yêu cầu cũ không gây hại) · sai chữ ký (HMAC trên đúng byte thô, `crypto.subtle.verify`) → 401 · dữ liệu sai dạng (zod, kể cả ngày giờ không có thật) → 400 · `id = 0` (nút "Gửi thử") hoặc tiền ra → bỏ qua, trả thành công · tài khoản khác → bỏ qua, ghi cảnh báo kèm 4 số cuối · còn lại gọi `apply_bank_transaction`, rồi báo `#com-admin` (trừ khi `duplicate`).
- Tin `#com-admin`: mã đơn lấy từ database (đơn đã khớp), nội dung chuyển khoản do người chuyển gõ được gộp thành một dòng và để trong khung code (không chèn được link, định dạng, dòng giả); mọi tin Discord tắt khung xem trước link (`flags: 4`).
- Tài khoản quán khớp khi `accountNumber` **hoặc** `subAccount` (tài khoản ảo VA) bằng `settings.bank_account_no`: ngân hàng nhận qua VA thì Cài đặt lưu số VA.
- Migration `009_bank_code_matching.sql`: ứng viên là mã SePay tách được (cắt về đúng `CM` + 6 ký tự) và mọi chuỗi `CM` + 6 ký tự ở từng vị trí trong nội dung. Mã SePay khớp đơn có thật thì dùng; không thì nội dung khớp đúng một đơn mới dùng, khớp từ hai đơn trở lên thì `no_order` để admin gán tay.
- Cấu hình SePay nên đặt: "Cấu trúc mã thanh toán" tiền tố `CM`, hậu tố **đúng 6** ký tự, loại "Số và chữ"; webhook sự kiện tiền vào, JSON, HMAC-SHA256, **không** bật "Chỉ gửi khi có mã thanh toán". Kiểm tra luật nội dung riêng của ngân hàng (VD VietinBank cá nhân cần `SEVQR`) khi cấu hình.
- **VietinBank** (Baro dùng, 30/11/2026): tài khoản cá nhân và hộ kinh doanh chỉ đẩy giao dịch về SePay khi nội dung **bắt đầu bằng `SEVQR`** (docs.sepay.vn/ket-noi-vietinbank.html). Cách app xử lý:
  - Khi Cài đặt chọn VietinBank (BIN 970415), nội dung chuyển khoản tự thành `SEVQR CMxxxxxx` ở QR, ở khung "chuyển khoản tay" và ở câu nhắc khi chuyển thiếu (`src/client/lib/payments/transfer-content.ts`).
  - Mã đơn đứng sau vẫn được SePay tách ra và database nhận ra.
  - VietinBank cá nhân nhận tiền vào tài khoản chính, không cần VA.

### 11.3 Trang thanh toán chờ tiền về

- Subscribe Realtime `orders` (filter `id=eq.<orderId>`), **kèm polling dự phòng 5 giây**; dừng khi tab ẩn, khi đơn rời trạng thái `pending_payment`, hoặc khi hết hạn.
- `paid` → chuyển sang `/orders/:id/success`. `paid_amount > 0` nhưng chưa đủ → trạng thái "Chuyển thiếu". Quá `payment_expires_at` → trạng thái "Hết hạn" (nút "Đặt lại mâm này" tạo đơn mới cùng món).

### 11.4 Test

- Dùng **SePay CLI** để chuyển tiếp webhook về local và giả lập giao dịch trên sandbox; hoặc nút "Test send" trong dashboard SePay. Lưu ý: giao dịch sandbox mang số tài khoản sandbox nên webhook production bỏ qua; "Gửi thử" mang `id = 0` nên cũng chỉ được xác nhận, không ghi.
- **Giả lập trên production** (Phase 6): `node scripts/sepay-simulate.mjs --code CMxxxxxx --amount <số tiền> --account <số TK trong Cài đặt> --yes`. Script ký đúng như SePay bằng secret lấy từ biến môi trường hoặc `.dev.vars` (không nhận qua tham số), dùng **id âm** nên không bao giờ trùng giao dịch thật; `--id <id cũ>` để thử gửi lại. Giao dịch giả được ghi thật vào database.
- E2E: Playwright tự ký payload bằng `SEPAY_WEBHOOK_SECRET` của môi trường test rồi POST vào webhook.
- Tài liệu: https://developer.sepay.vn (Webhooks, xác thực, bảo mật), https://docs.sepay.vn/gioi-thieu-api.html (User API cho đối soát).

---

## 12. Cron

Một lịch duy nhất `*/5 * * * *` (UTC). Handler `scheduled()` quy đổi sang giờ VN rồi làm lần lượt:

1. `expire_overdue_orders()`.
2. `close_due_menus()` → với mỗi menu vừa đóng: gửi `#com-trua` "Đã chốt mâm", gửi `#com-admin` bảng tổng hợp theo món (đọc `menu_item_summary`).
3. Nếu giờ VN trong khoảng `09:45–09:49` và có menu đang mở → gửi `#com-trua` "Còn 15 phút là chốt mâm" (cron 5 phút chỉ rơi đúng một lần vào khoảng này).
4. Nếu `phút % 15 == 0`: **đối soát** — gọi SePay User API lấy giao dịch tiền vào 2 giờ gần nhất, giao dịch nào chưa có trong `bank_transactions` thì đưa qua `apply_bank_transaction`.

Bước 1 đã chạy từ Phase 5 (Baro duyệt làm sớm, `src/worker/services/scheduled.ts`) để đơn thử không giữ suất mãi và không chặn "1 đơn chờ/người"; bước 2–4 làm ở Phase 9.

**Cách làm ở Phase 9** (thay cho các bước 2–4 ở trên; migration `013_cron_jobs.sql`, `src/worker/services/scheduled.ts`):

- Mỗi bước chạy riêng: một bước lỗi không chặn các bước sau, nhưng cả lượt vẫn báo thất bại trong log.
- Dữ liệu cần báo được "nhận" trong database trước (mỗi thứ đúng một lần, kể cả khi hai lượt cron chồng nhau), rồi mới gửi Discord.
  - Chưa cấu hình webhook thì không nhận gì: cấu hình xong vẫn báo được.
  - Gửi không được thì trả lại (`release_cron_claims`) để lượt sau gửi lại.
- **Chốt mâm** gồm hai bước: `close_due_menus()` đổi trạng thái, rồi `claim_closing_announcements()` báo (cột `daily_menus.closing_announced_at`). Lỗi đọc dữ liệu hay Discord sau khi chốt thì lượt sau báo lại. Chỉ báo cho mâm **hôm nay**; menu ngày cũ còn sót thì chốt lặng lẽ.
  - `#com-admin` bảng gửi quán trước, bỏ đơn giả lập. Logic bảng gửi quán ở `src/shared/shop-summary.ts`, dùng chung với trang admin.
  - Bảng gửi quán tới admin rồi mới gửi `#com-trua` "Đã chốt mâm" kèm số suất trả bằng tiền thật; không ai đặt thì không gửi.
- **Nhắc chốt:** `claim_closing_reminders()` chọn mâm hôm nay còn 5–15 phút tới giờ chốt THẬT (theo Cài đặt, không cố định 09:45), mỗi mâm một lần; tin ghi "Còn N phút".
- **Cần hoàn tiền:** `claim_new_refunds(10)` → gộp thành một tin `#com-admin` (cột mới `refunds.notified_at`).
- **Đối soát** (Baro chọn phương án B, 28/11/2026):
  - Đọc giao dịch tiền vào 2 giờ gần nhất của **mọi** tài khoản trong SePay (`GET my.sepay.vn/userapi/transactions/list`, token `SEPAY_API_TOKEN`).
  - Giao dịch của tài khoản quán (số tài khoản hoặc VA trong Cài đặt) mà database chưa có → `reconcile_bank_transaction`, tối đa 10 mỗi lượt → một tin `#com-admin`.
  - Tài liệu SePay không nói id của API trùng id của webhook, nên cùng một giao dịch có thể mang hai id. Lớp chặn trùng nằm trong `apply_bank_transaction` (013), dùng chung cho cả webhook và đối soát:
    - khoá theo số tiền để hai đường không ghi song song;
    - giao dịch từ **nguồn khác** (webhook ↔ đối soát) mà cùng số tiền và cùng mã tham chiếu hoặc cùng giờ ngân hàng với một giao dịch đã ghi thì coi là nghi trùng, KHÔNG ghi;
    - giao dịch nghi trùng lưu vào `bank_transaction_suspects` và báo `#com-admin` một lần;
    - cùng nguồn thì không coi là trùng (hai khoản thật cùng tiền, cùng giây qua webhook vẫn được ghi).
  - Tiền mang mã đơn có thật vào tài khoản KHÁC Cài đặt → cảnh báo `#com-admin` một lần mỗi giao dịch, chỉ hiện 4 số cuối tài khoản (bảng `sepay_foreign_alerts` chỉ lưu id). Không lưu gì khác của tài khoản lạ.
  - SePay trả 429 thì bỏ lượt; thiếu token hoặc chưa điền tài khoản nhận tiền thì bỏ qua và ghi cảnh báo.
  - Mỗi giao dịch xử lý riêng: một giao dịch lỗi không chặn các giao dịch sau.
  - Tài khoản khác chỉ được kiểm tra kỹ khi nội dung có dạng mã đơn (giới hạn CPU của Worker).
  - Phase 10 (migration 014, Baro duyệt 29/11/2026): giao dịch nghi trùng hiện ở đầu tab "Giao dịch chưa khớp" (`/admin/orders`), xếp cạnh giao dịch đã ghi mà nó giống.
    - "Ghi nhận (là khoản khác)" ghi như giao dịch thường (`accept_suspect_transaction`).
    - "Bỏ qua (đúng là trùng)" cần lý do (`dismiss_suspect_transaction`).
    - Dòng đã xử lý vẫn giữ lại để đối chiếu. Số trên huy hiệu "Đơn hàng" có tính cả giao dịch nghi trùng.

Cron chạm DB mỗi 5 phút nên project Supabase không bị pause vì thiếu activity. Giới hạn free: 10 ms CPU, 50 subrequest mỗi lần chạy — giữ số lần gọi API trong một lần cron thấp.

---

## 13. Thông báo Discord

Gửi bằng `fetch(webhookUrl, { method: 'POST', body: JSON.stringify({ content, allowed_mentions: { parse: [] } }) })`. Luôn để `allowed_mentions.parse = []` để không lỡ tag `@everyone`. Lỗi Discord **không được** làm hỏng luồng chính (bọc try/catch, chạy trong `waitUntil`).

| Sự kiện | Kênh | Nội dung (giọng thân mật miền Bắc) |
|---|---|---|
| Publish menu | `#com-trua` | `🍱 **Mâm cơm thứ Hai 30/11 đã mở!** Chốt lúc 10:00 nhé cả nhà.` + danh sách `• Tên món — 40.000đ` + `👉 Đặt tại: <APP_URL>` |
| 09:45 | `#com-trua` | `⏰ Còn 15 phút là chốt mâm! Ai chưa đặt thì nhanh tay nha 👉 <APP_URL>` |
| Chốt 10:00 | `#com-trua` | `🔒 Đã chốt mâm hôm nay: <X> suất. Cơm về lúc 12:00 nhé!` |
| Chốt 10:00 | `#com-admin` | Bảng gửi quán: `Cơm rang dưa bò x3`, `Gà rang gừng x2`, ... + tổng suất |
| Cơm đã tới | `#com-trua` | `🛶 Cơm về tới văn phòng rồi! Ra lấy kẻo nguội nha cả nhà.` |
| Đơn đã trả | `#com-admin` | `✅ CMA7K2Q9 · Lan Nguyễn · 3 suất · 124.000đ` |
| Giao dịch không khớp | `#com-admin` | `⚠️ Giao dịch không khớp đơn: 45.000đ · nội dung "tien com" · vào Admin › Giao dịch chưa khớp` |
| Cần hoàn tiền | `#com-admin` | `↩️ Cần hoàn 124.000đ cho Lan Nguyễn (lý do: hủy đơn CMA7K2Q9)` |
| Đối soát bù giao dịch | `#com-admin` | `🔎 Đối soát SePay: N giao dịch webhook chưa ghi nhận` + mỗi giao dịch một dòng (kể cả giao dịch nghi trùng, không ghi) |
| Tiền vào nhầm tài khoản | `#com-admin` | `⚠️ Có N khoản mang mã đơn chuyển vào tài khoản •••• 1234, không phải tài khoản nhận tiền trong Cài đặt` |

---

## 14. Design system "Mâm cơm Ninh Bình"

**Tham chiếu chính xác:** các file trong `docs/design/` (xem `docs/design/README.md` cách đọc). Lấy đúng màu, chữ, khoảng cách, SVG từ đó. Mockup dùng inline style; khi code thì chuyển sang Tailwind + component.

### 14.1 Tinh thần

Thân mật, vui vẻ, có cảm tình, chất miền Bắc / Ninh Bình: giấy dó, tranh Tràng An (núi đá vôi, ruộng lúa, cò trắng, thuyền nan, nón lá), chiếu cói Kim Sơn, bát men lam, đũa son, dấu triện đỏ, sóng nước. Nét viền mực đậm và bóng đổ khối như tranh in mộc bản.

### 14.2 Token màu

| Token | Hex | Dùng cho |
|---|---|---|
| `--paper` | `#F6EFE0` | Nền giấy dó |
| `--paper-raised` | `#FFFBF2` | Thẻ, header, input nổi |
| `--ink` | `#23201C` | Chữ chính, viền, bóng đổ |
| `--ink-soft` | `#4A4136` | Đoạn văn phụ |
| `--ink-muted` | `#5E5446` | Chú thích |
| `--son` | `#B8322A` | **Màu chính** (đỏ son): CTA, giá, dấu triện |
| `--son-dark` | `#8E2A1F` | Link, chữ đỏ trên nền sáng |
| `--nui` | `#2F6B5E` | Xanh núi: thành công, header khối "Mâm của bạn", footer |
| `--nui-mid` / `--nui-pale` / `--nui-bg` | `#6E9E8A` / `#B9D1C2` / `#E3EFE6` | Núi xa, nền trạng thái chờ |
| `--lua` | `#E3A93B` | Vàng lúa: cảnh báo, gạch chân lượn sóng |
| `--lua-bg` / `--lua-ink` | `#FBE7B5` / `#5C3F04` | Nền và chữ chip cảnh báo |
| `--men-lam` | `#2B5C8A` | Xanh men lam: hoa văn bát, toast thông tin |
| `--coi` / `--coi-line` | `#ECDBA9` / `#D3B979` | Chiếu cói |
| `--danger-bg` | `#F6D9D3` | Nền trạng thái lỗi/hết hạn |
| `--line-dash` | `#CDBD9C` | Đường kẻ chấm/gạch |

Admin đổi màu chính trong mockup được 4 lựa chọn (`#B8322A`, `#2F6B5E`, `#8E2A1F`, `#2B5C8A`); **v1 cố định đỏ son**.

### 14.3 Chữ, viền, bóng

- **Font:** `Baloo 2` (tiêu đề, 700–800), `Be Vietnam Pro` (nội dung, 400–800), `Patrick Hand` (chữ viết tay: lời chào, số suất, ghi chú). Fallback lần lượt: `system-ui`, `system-ui`, `'Comic Sans MS', cursive`.
- **Cỡ chữ tham khảo:** H1 desktop 56–74px / mobile 34–42px; H2 40–44px; tiêu đề thẻ món 23px (mobile 18px); nội dung 16px (mobile 15px).
- **Viền:** 2–2.5px solid `--ink`; khung lớn 3px.
- **Bo góc:** 10 (dấu triện) · 12–16 (nút, input) · 20–24 (thẻ) · 999 (chip, pill).
- **Bóng đổ khối:** `2px 2px 0 var(--ink)` (nhỏ) · `4px 4px 0` (thẻ, nút) · `6–8px 6–8px 0` (khung lớn). Toast dùng bóng **màu theo loại**.
- **Dấu triện:** nền `--son`, viền mực, `box-shadow: inset 0 0 0 5px var(--son), inset 0 0 0 7px rgba(255,251,242,.9)`, xoay −2° đến −10°.

Gợi ý `src/client/styles/index.css`:

```css
@import "tailwindcss";

@theme {
  --color-paper: #F6EFE0;  --color-paper-raised: #FFFBF2;
  --color-ink: #23201C;    --color-ink-soft: #4A4136;  --color-ink-muted: #5E5446;
  --color-son: #B8322A;    --color-son-dark: #8E2A1F;
  --color-nui: #2F6B5E;    --color-nui-mid: #6E9E8A;   --color-nui-pale: #B9D1C2; --color-nui-bg: #E3EFE6;
  --color-lua: #E3A93B;    --color-lua-bg: #FBE7B5;    --color-lua-ink: #5C3F04;
  --color-men-lam: #2B5C8A;
  --color-coi: #ECDBA9;    --color-coi-line: #D3B979;
  --color-danger-bg: #F6D9D3; --color-line-dash: #CDBD9C;
  --font-display: "Baloo 2", system-ui, sans-serif;
  --font-body: "Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-hand: "Patrick Hand", "Comic Sans MS", cursive;
  --shadow-block-sm: 2px 2px 0 var(--color-ink);
  --shadow-block: 4px 4px 0 var(--color-ink);
  --shadow-block-lg: 6px 6px 0 var(--color-ink);
}

/* Ánh xạ biến của shadcn sang token */
:root {
  --background: var(--color-paper);       --foreground: var(--color-ink);
  --card: var(--color-paper-raised);      --card-foreground: var(--color-ink);
  --popover: var(--color-paper-raised);   --popover-foreground: var(--color-ink);
  --primary: var(--color-son);            --primary-foreground: var(--color-paper-raised);
  --secondary: var(--color-paper);        --secondary-foreground: var(--color-ink);
  --muted: #EFE4D6;                       --muted-foreground: var(--color-ink-muted);
  --accent: var(--color-lua-bg);          --accent-foreground: var(--color-ink);
  --destructive: var(--color-son);
  --border: var(--color-ink);             --input: var(--color-ink);  --ring: var(--color-nui);
  --radius: 1rem;
}
```

### 14.4 Thành phần trang trí (`components/brand/`)

Lấy SVG từ file design tương ứng, đóng thành component React:

| Component | Nguồn | Ghi chú |
|---|---|---|
| `DoPaperBg` | pattern `doPaper` (NinhBinh) | Nền giấy dó, đặt ở layout gốc |
| `CoiPattern variant="red|green|blue"` | `coiRed/Green/Blue` | Nền ô ảnh món, chọn theo `dish.id % 3` |
| `SongNuoc` | `songNuoc` | Dải sóng nước dưới hero và dưới header "Mâm của bạn" |
| `BatMenLam topping` | SVG bát trong thẻ món | Topping theo `id % 10`: `#A8552E #8C5A2B #D49A3A #C9472F #C98A3A #A33E26 #E1B43C #D9A441 #6E7F3A #7A3F27` |
| `TranhTrangAn` | khung tranh hero (NinhBinh) | Kèm dấu triện "TRÀNG AN" |
| `ThuyenCom` | tranh ở ThanhCong | Thuyền nan chở bát cơm |
| `NuiFooter` | footer (NinhBinh) | Dải núi + nền xanh núi |
| `Seal` | các dấu triện | Props: `tone`, `rotate`, children |

Tất cả SVG trang trí có `aria-hidden="true"`; SVG mang nghĩa có `role="img"` + `aria-label`.

### 14.5 Giọng văn

Thân mật, ngắn, miền Bắc: "Lan ơi, trưa nay ăn gì đấy?", "Mâm cơm hôm nay", "Mâm của bạn", "Chọn", "Đặt cơm thôi!", "HẾT MẤT RỒI", "hẹn mai nhé!", "Chúc cả nhà ngon miệng!". Dùng từ miền Bắc: bát, đậu phụ, nem rán, cơm rang. Tên người lấy từ `profiles.full_name` (tên gọi = từ **đầu tiên**: tên Google ở công ty theo kiểu "Tên Họ", VD "Bảo Phạm Gia" → "Bảo ơi,"; Baro chốt 28/11/2026).

### 14.6 Quy tắc chung

- Vùng bấm tối thiểu **44px**; tương phản chữ tối thiểu 4.5:1 (đã kiểm với bảng màu trên).
- Dùng phần tử thật: `<button>`, `<a>`, `<input>` + `<label>`; nút chỉ có icon phải có `aria-label`.
- Responsive: desktop ≥1024px có cột "Mâm của bạn" bên phải; mobile dùng thanh dưới cùng + Sheet trượt lên.
- **Không** dùng emoji trong giao diện web (Discord thì được).

---

## 15. Đặc tả màn hình

Routes:

| Path | Màn | Design |
|---|---|---|
| (modal) | Đăng nhập | `DangNhap`, `DangNhapMobile` |
| `/auth/callback` | Xác nhận đăng nhập | `TaiTrang` (biến thể "Sau khi đăng nhập") |
| `/` | Mâm hôm nay | `NinhBinh`, `NinhBinhMobile` |
| `/orders/:id/pay` | Thanh toán | `ThanhToan`, `ThanhToanMobile` |
| `/orders/:id/success` | Thành công | `ThanhCong`, `ThanhCongMobile` |
| `/my-orders` | Đơn của tôi | `DonCuaToi`, `DonCuaToiMobile` |
| `/admin/menu` · `/admin/orders` · `/admin/settings` | Admin | `AdminMenu`, `AdminDonHang`, `AdminCaiDat` (chỉ desktop) |

Toast và hộp thoại dùng chung: `ThongBao`.

### 15.1 Đăng nhập

Modal (desktop, Dialog) / sheet trượt từ dưới (mobile, Sheet) phủ lên trang đang xem. Nội dung: tranh Tràng An nhỏ có thuyền nan nhấp nhô, "Khoan đã nào," (viết tay), tiêu đề "Đăng nhập để đặt cơm nhé", một câu giải thích, **chip vàng "Mâm của bạn: N suất · X đ — vẫn giữ nguyên sau khi đăng nhập"** (ẩn nếu giỏ trống, VD mở từ nút header), nút duy nhất **"Tiếp tục với Google"**, dòng nhỏ "Chỉ nhận tài khoản @ticketbox.vn · chỉ lấy tên và email".

- Trạng thái: **Mặc định** · **Đang chuyển** (nút disabled + spinner "Đang chuyển sang Google…") · **Sai tài khoản** (khung đỏ nhạt báo email vừa dùng không phải mail công ty, nút đổi thành "Thử lại với Google").
- Nút Google phải dùng **asset chính thức theo hướng dẫn thương hiệu "Sign in with Google"** (mockup chỉ để ô "logo" giữ chỗ); giữ khung viền mực + bóng đổ của design system bao quanh.
- Đóng bằng nút ×, phím Esc, bấm ra ngoài; focus vào nút Google khi mở, trả focus khi đóng.
- Header khi chưa đăng nhập: nút "Đăng nhập" (viền mực) thay cho avatar; lời chào "Cả nhà ơi," thay cho "<tên> ơi,".

**Chấp nhận khi:** chưa đăng nhập vẫn xem mâm, thêm món vào giỏ được; bấm "Đặt cơm thôi!" mở modal; đăng nhập xong quay lại và **tự đặt đơn** với đúng giỏ cũ; gmail bị từ chối và modal hiện trạng thái "Sai tài khoản".

### 15.2 Mâm hôm nay

- **Ai cũng xem được** (không cần đăng nhập). Bấm "Đặt cơm thôi!" khi chưa đăng nhập → mở modal 15.1.
- **Nguồn dữ liệu:** menu `published` có `closes_at` sớm nhất mà còn lớn hơn `now()`; không có thì lấy menu `closed` gần nhất của hôm nay để hiện trạng thái đã chốt.
- **Trạng thái trang:** đang mở (đếm ngược dấu triện "Chốt mâm sau 01:24") · đã chốt ("Đã chốt mâm · hẹn mai nhé!") · chưa có menu ("Hôm nay chưa có mâm, chờ chút nhé") · quán nghỉ (`settings.is_open = false`).
- **Thẻ món:** ô chiếu cói + bát men lam, tên, giá, chip `tag` (VD "Đặc sản Ninh Bình"), chip "Còn N suất · nhanh tay nhé!" khi `quota - taken ≤ 3`, dấu "HẾT MẤT RỒI" khi hết suất hoặc `is_available = false`. Nút "Chọn" → stepper (− số +).
- **Mâm của bạn:** desktop cột phải, mobile thanh dưới + Sheet. Dòng món kèm số suất viết tay, ô "Ghi chú (đặt hộ ai?)", tổng tiền, nút "Đặt cơm thôi!", dòng nhắc 15 phút + hủy trước 10 giờ.
- **Phí dịch vụ:** khi `settings.service_fee > 0`, thêm dòng "Phí dịch vụ" ngay trên tổng tiền (tạm tính ở FE chỉ để hiển thị, số chính thức do DB tính) và gợi ý viết tay "Đặt chung một đơn cho cả nhóm thì chỉ mất một lần phí nhé!". Dòng mô tả dưới tiêu đề "Mâm cơm hôm nay" đổi theo: phí = 0 → "giá trọn suất, không phụ phí"; phí > 0 → "phí dịch vụ <X>đ/đơn" (mockup đang vẽ trường hợp phí = 0).
- **Giỏ (Zustand persist):** lưu theo `menuId`; menu đổi thì xoá giỏ cũ. Mỗi lần mở trang, đối chiếu lại giá/tình trạng; món hết thì bỏ khỏi giỏ và báo.
- **Đặt:** `POST /api/orders` → điều hướng `/orders/:id/pay`.

**Chấp nhận khi:** không vượt 10 suất; đơn chờ thứ hai hiện dialog; món hết giữa chừng hiện dialog "Ối!" và cập nhật tổng; sau 10:00 không đặt được; giao diện đúng mockup ở 1280px và 390px.

### 15.3 Thanh toán

Theo mục 11. Trạng thái: **Đang chờ** (thẻ xanh, ba chấm), **Chuyển thiếu** (thẻ vàng, QR đổi số còn thiếu), **Hết hạn** (dấu "HẾT HẠN" phủ QR, nút "Đặt lại mâm này"). Đồng hồ "còn mm:ss" và thanh thời gian theo `payment_expires_at`. Mobile có nút "Lưu ảnh QR" và hướng dẫn quét ảnh từ thư viện. Có nút "Hủy đơn".

**Chấp nhận khi:** giả lập webhook đủ tiền thì trong ≤5 giây tự sang trang thành công; webhook thiếu tiền thì hiện "còn thiếu"; quá hạn thì hiện "Hết hạn" và suất đã được trả.

### 15.4 Thành công

Dấu "ĐÃ NHẬN TIỀN", "Xong rồi nhé, <tên>!", tranh thuyền chở cơm, hành trình 4 bước (Đặt món ✓ → Thanh toán ✓ → Chốt mâm 10:00 → Cơm tới <giờ giao>), phiếu cơm (có dòng "Phí dịch vụ" nếu đơn có phí), ghi chú, nút "Xem đơn của tôi" / "Về mâm hôm nay".

### 15.5 Đơn của tôi

Danh sách đơn theo ngày (mới nhất trước): mã, món, tổng, trạng thái (chip màu), nút "Thanh toán tiếp" (đơn chờ) hoặc "Hủy đơn" (trước giờ chốt). Đơn bị hủy/hết hạn có hoàn tiền → hiện trạng thái hoàn ("Đang chờ hoàn" / "Đã hoàn"). Mục "Tài khoản nhận hoàn" để lưu sẵn (ngân hàng, số TK, tên chủ TK — cập nhật trực tiếp `profiles`).

**Luồng hủy:** chưa trả → AlertDialog "Hủy đơn CMxxxx?"; đã trả mà chưa có TK nhận hoàn → Dialog form hoàn tiền (lưu profile rồi gọi hủy).

- Baro chọn cách A (28/11/2026): form hoàn tiền **không** có ô "Lưu cho lần sau"; tài khoản nhập lúc hủy luôn được lưu vào hồ sơ (dòng hoàn tiền chụp tài khoản từ hồ sơ lúc tạo). Đã trả và đã có tài khoản → hỏi lại kèm "tiền về <ngân hàng> •••• 6789". Số tiền hoàn khi tự hủy = phần đã trả cho đơn trừ phí dịch vụ.
- Migration `011_refund_account_checks.sql`: tài khoản nhận hoàn trong hồ sơ phải là BIN 6 số, số tài khoản 4–20 chữ số, tên 1–50 ký tự, điền đủ cả ba hoặc để trống cả ba.

### 15.6 Admin · Mâm hôm nay (`/admin/menu`)

- Chọn ngày (mặc định hôm nay; lên menu trước cho ngày khác được, menu mở ngay khi Publish).
- **Thư viện món**: thêm/sửa/lưu trữ món (tên, giá mặc định, tag).
- **Menu ngày**: tick món từ thư viện, sửa giá ngày, số suất (để trống = không giới hạn), bật/tắt, kéo sắp xếp (tuỳ chọn). Nút "Copy menu hôm trước".
- Nút **Publish** (gọi API → Discord), **Chốt sớm**, hiển thị trạng thái menu và số suất đã giữ.
- Món đã có đơn: chỉ cho tắt, không cho xoá khỏi menu.
- Quy tắc Baro duyệt 28/11/2026: Publish chỉ với menu nháp, chưa qua giờ chốt, quán đang mở nhận đơn, có món đang bật và còn suất; đã publish thì không quay lại nháp. Chốt sớm cắt luôn hạn trả tiền của đơn đang chờ. "Copy menu hôm trước" lấy menu gần nhất trước ngày đang xem, chép món, giá, số suất, bật/tắt, bỏ món đã lưu trữ; chỉ khi ngày đó chưa có menu. Ngày đã qua chỉ xem.
- Bổ sung sau review Phase 4 (quy tắc nằm ở DB, migration 008): ngày đã qua và menu đã chốt không thêm, sửa, bỏ món được (`MENU_READ_ONLY`); chỉ xoá được menu nháp của hôm nay trở đi (nút "Xoá menu nháp", dùng khi lỡ tạo menu sau giờ chốt); menu đã publish không xoá được (`MENU_NOT_DRAFT`). Món đã lưu trữ khôi phục được ở mục "Món đã lưu trữ" cuối thư viện (tên món là duy nhất nên không tạo lại cùng tên được). Bấm Publish hiện hộp xác nhận (Baro chọn 28/11/2026), vì publish không quay lại nháp được.

Mockup `AdminMenu` chưa vẽ form thêm/sửa/lưu trữ món và trạng thái "ngày chưa có menu" (gợi ý "Copy menu hôm trước" hoặc "Tạo menu trống"): dựng theo component có sẵn (Baro đồng ý 28/11/2026). Admin chỉ có mockup desktop; trên mobile thanh bên thành thanh điều hướng ở trên, bảng cuộn ngang.

### 15.7 Admin · Đơn hàng (`/admin/orders`)

Realtime. Tabs:

- **Gửi quán:** tổng suất theo món (từ `menu_item_summary`), nút "Chép" ra text để dán Zalo/Discord.
- **Phát cơm:** theo người đặt: tên, món, ghi chú đặt hộ, trạng thái.
- **Cần hoàn tiền:** mỗi dòng có QR hoàn (VietQR với TK người nhận, nội dung `HOAN <code>`), nút "Đã hoàn" (`status = done`, `done_at = now()`). Dòng thiếu TK nhận → lấy từ profile hiện tại nếu có, không thì hiện "Chưa có tài khoản — nhắn người đặt".
- **Giao dịch chưa khớp:** `bank_transactions` có `match_status = 'no_order'`; ô nhập mã đơn → "Gán vào đơn", hoặc "Tạo yêu cầu hoàn".

Nút **"Cơm đã tới"** (API → Discord). Admin hủy đơn bất kỳ.

Bổ sung cho mockup `AdminDonHang` (Baro đồng ý 28/11/2026): thêm cột trạng thái ở tab Phát cơm (trước giờ chốt còn đơn chờ thanh toán); hộp thoại admin hủy đơn có ô ghi chú lý do; trạng thái trống cho từng tab. Số cạnh mục "Đơn hàng" ở thanh bên = số việc còn tồn (cần hoàn + giao dịch chưa khớp). Hai tab "Cần hoàn tiền" và "Giao dịch chưa khớp" hiện mọi việc còn tồn, không lọc theo ngày.

Ghi chú khi làm Phase 8:

- Migration `012_admin_operations.sql`:
  - Hàm mới, chỉ `service_role` gọi được:
    - `mark_refund_done`;
    - `refund_unmatched_transaction` (dòng hoàn `manual`, tài khoản phải hợp lệ như 011);
    - `ignore_unmatched_transaction` (lý do bắt buộc, cột mới `bank_transactions.admin_note`);
    - `mark_menu_delivered` (chỉ mâm hôm nay, sau giờ chốt, một lần).
  - `admin_cancel_order` báo `ORDER_NOT_FOUND` khi id không có thật, và lưu lý do trống thành NULL.
  - Bỏ quyền ghi trên `refunds` và `bank_transactions` của `authenticated` (admin chỉ đọc, ghi qua Worker), bỏ policy `refunds_admin`.
  - Thêm `refunds`, `bank_transactions` vào Realtime.
- Nút "Bỏ qua" ở tab Giao dịch chưa khớp (Baro duyệt 28/11/2026): cho tiền giả lập lúc thử, lãi ngân hàng, chủ quán tự nạp... Giao dịch vẫn còn trong bảng để đối soát.
- "Gán vào đơn" hỏi lại trước khi gán, kèm tên người đặt, tổng tiền và trạng thái của đơn mang mã đó.
- Tab Gửi quán tính tổng suất từ món của các đơn đã trả mà trang đã tải (cùng điều kiện với view `menu_item_summary`), khỏi phải hỏi thêm một lần.
- Đơn trả bằng tiền giả lập **không** tính vào tin gửi quán và số liệu đầu trang (trang ghi rõ số đơn bị bỏ ra). Dòng hoàn giả lập không có QR.
- Trang nghe Realtime 3 bảng `orders`, `refunds`, `bank_transactions` và tự hỏi lại mỗi 20 giây phòng khi Realtime rớt.
- "Giả lập": dòng hoàn hoặc đơn có ít nhất một giao dịch `sepay_id < 0` đều bị đánh dấu (đánh dấu thừa thì admin kiểm tra lại; bỏ sót thì có thể chuyển tiền thật).
- Hoàn tay cho giao dịch không có đơn: nội dung chuyển khoản `HOAN GD<sepay_id>`.

### 15.8 Admin · Cài đặt (`/admin/settings`)

Công tắc tổng "Quán mở/nghỉ", giờ chốt, hạn thanh toán, giới hạn suất/đơn, đơn/ngày, nơi giao, giờ giao, tài khoản nhận tiền (chọn ngân hàng → lưu **BIN**, số TK, tên chủ TK), **phí dịch vụ mỗi đơn** (đ, 0 = không thu; kèm dòng "Tháng này đã nhận <N> giao dịch tiền vào" (đếm từ `bank_transactions`) để Baro so với quota gói SePay mà chỉnh phí). Thanh "giao dịch tháng này" so với hạn mức gói SePay Free (50 giao dịch/tháng, hằng số trong code; đổi gói thì sửa hằng số). Đổi `cutoff_time` chỉ áp dụng cho menu tạo sau đó; đổi phí chỉ áp dụng cho đơn tạo sau đó. Giới hạn (form và CHECK ở DB, migration 008): hạn thanh toán 5–60 phút, tối đa 1–50 suất/đơn, 1–20 đơn/ngày, phí 0–20.000đ, nơi giao ≤ 120 ký tự; tài khoản nhận tiền để trống cả ba ô, hoặc có đủ ngân hàng (BIN 6 số) và số tài khoản (4–20 chữ số).

### 15.9 Toast & hộp thoại

| Loại | Toast | Màu bóng | Tự ẩn |
|---|---|---|---|
| Thành công | "Đã nhận tiền, ngon lành!" · "Cơm về tới văn phòng rồi!" | `--nui` | 4s |
| Thông tin | "Đã thêm <món> vào mâm" (nút Hoàn tác) | `--men-lam` | 4s |
| Chú ý | "Còn 15 phút là chốt mâm" · "Mới nhận X, còn thiếu Y" | `--lua` | 6s |
| Trung tính | "Đã chốt mâm hôm nay" | `--ink` | 4s |
| Lỗi | "<món> vừa hết suất" · "Mất kết nối mạng" (nút Thử lại) | `--son` | giữ tới khi đóng |

Vị trí: góc trên phải (desktop), trên giữa (mobile); tối đa 3 cái. Đang ở trang thanh toán mà tiền về thì **chuyển trang**, không cần toast.

Hộp thoại: Hủy đơn chưa trả (AlertDialog) · Hủy đơn đã trả + form hoàn tiền (Dialog) · Còn đơn chờ thanh toán · Món vừa hết lúc đặt · Mâm của bạn trên mobile (Sheet). Nút nguy hiểm màu son, nằm bên phải.

### 15.10 Màn chờ & trạng thái đang tải

Design: `TaiTrang`, `TaiTrangMobile`, `TrangThaiTai`.

| Khi nào | Hiển thị |
|---|---|
| Lần đầu mở app (chờ khôi phục session + tải menu) | **Màn chờ toàn trang**: bát men lam bốc khói trên chiếu cói, "Cơm Trưa nhà mình", "Đang dọn mâm…" (chấm nhảy), thanh tiến trình sọc lúa, chip mẹo, dải núi có thuyền nan chèo qua lại. Hiện **tối thiểu ~400ms** để không chớp; quá 8s thì hiện thêm nút "Tải lại". Nên đặt sẵn bản HTML/CSS tĩnh của màn này trong `index.html` để hiện ngay trước khi JS tải xong |
| `/auth/callback` | Cùng màn chờ, chữ "Đang xác nhận đăng nhập…" |
| Đổi trang | Thanh sọc lúa mảnh chạy trên cùng |
| Tải lại dữ liệu trong trang (menu, đơn, admin) | **Skeleton** đúng bố cục thật: khối nhấp nháy màu giấy, ô ảnh món giữ hoa văn chiếu cói mờ |
| Trang thanh toán đang tạo đơn / chờ ảnh QR | Khung QR nhấp nháy + bát bốc khói, "Đang tạo mã QR…" |
| Nút đang gửi | Nút disabled + spinner + chữ đổi: "Đang dọn mâm…" (đặt cơm), "Đang thêm", "Đang hủy…", "Đang lưu…" |

Mọi animation tắt khi `prefers-reduced-motion: reduce`. Vùng đang tải có `role="status"` / `aria-busy="true"`.

- Mẹo trên màn chờ không ghi giờ chốt: lúc mới mở app chưa biết giờ chốt, admin lại có thể đổi (Baro chốt 28/11/2026).
- JS không tải được: sau 10 giây màn chờ tĩnh hiện "Mâm dọn lâu quá? Tải lại trang". Không tải được một trang tải riêng (VD tab cũ sau deploy): app tự tải lại một lần, vẫn lỗi thì hiện màn lỗi "Ối, trang chưa dọn ra được" có nút "Tải lại".

---

## 16. Bảo mật

- Secret chỉ nằm trong `wrangler secret`/GitHub secrets; **không commit**, không log.
- RLS bật cho mọi bảng; `anon` không đọc được gì; người dùng chỉ thấy đơn của mình.
- RPC chỉ `service_role` gọi; Worker lấy `user_id` từ JWT đã verify.
- Webhook: HMAC + timestamp + kiểm tra `accountNumber` (+ IP allowlist của SePay nếu muốn).
- Rate limit theo email; idempotency key khi tạo đơn.
- Giá tính ở DB; snapshot giá vào `order_items`.
- Discord: `allowed_mentions.parse = []`.
- Devtools guard (răn đe, **không phải** lớp bảo mật):

```ts
// src/client/lib/devtools-guard.ts
import DisableDevtool from 'disable-devtool';
export function enableDevtoolsGuard() {
  if (import.meta.env.DEV) return;
  DisableDevtool({
    md5: import.meta.env.VITE_DDT_MD5,   // bypass: thêm ?ddtk=<key bí mật> vào URL
    disableMenu: true,
    ondevtoolopen() { window.location.replace('https://thuvienphapluat.vn/'); },
  });
}
```

Cách làm thật ở Phase 10 (`src/client/lib/devtools-guard.ts`), khác bản phác trên:

- Chỉ bật khi đủ cả ba: bản build production, đã đặt `VITE_DDT_MD5`, và máy có chuột (desktop). Trên điện thoại các cách phát hiện dễ báo nhầm, mà báo nhầm là đẩy người đặt cơm thật sang trang khác.
- Bỏ các cách phát hiện theo kích thước cửa sổ và theo thời gian (Size, Performance, Debugger) vì dễ báo nhầm.
- `disable-devtool` (0.3.9) tải riêng lúc trình duyệt rảnh, không nằm trong bundle trang chủ.

**Kiểm tra bảo mật database ngày 30/11/2026:** kết quả, việc phải làm trên dashboard, quy trình khi có người nghỉ việc và cách làm backup an toàn nằm ở `docs/SECURITY.md`. Phần sửa được bằng SQL là migration 015, có test `supabase/tests/20_security.sql`.

---

## 17. Lộ trình theo Phase

Mỗi phase: làm xong → `npm run typecheck && npm run lint && npm test` → commit `feat(phase-N): ...` → đánh dấu `[x]` trong file này → tóm tắt cho Baro những gì cần làm tay (nếu có).

### Phase 0 — Việc Baro làm tay (trước khi code)

- [ ] Mở tài khoản ngân hàng riêng (ưu tiên ngân hàng có API trực tiếp với SePay).
- [ ] Đăng ký SePay, liên kết tài khoản; tạo webhook (chưa có URL thì để sau), lấy Secret Key và API token.
- [ ] Tạo Cloudflare account (subdomain workers.dev: `comnhaminh`), Supabase project `com-trua` (Singapore), repo GitHub private `com-trua`.
- [ ] Tạo Google OAuth client; **thử đăng nhập bằng tài khoản @ticketbox.vn**.
- [ ] Tạo 2 webhook Discord: `#com-trua`, `#com-admin`.

### Phase 1 — Scaffold & deploy

- [x] `npm create cloudflare@latest` (React + Vite + Worker), thêm Hono, Tailwind v4, shadcn (`init`), ESLint/Prettier, Vitest, path alias `@client`, `@worker`, `@shared`.
- [x] `wrangler.jsonc` theo mẫu dưới; route `/api/health`.
- [x] Nối GitHub với Workers Builds, khai báo build vars; deploy được lên `*.workers.dev`.

```jsonc
{
  "name": "com-trua",
  "main": "src/worker/index.ts",
  "compatibility_date": "<ngày setup>",
  "assets": { "not_found_handling": "single-page-application", "run_worker_first": ["/api/*"] },
  "triggers": { "crons": ["*/5 * * * *"] },
  "ratelimits": [
    { "name": "ORDER_LIMITER", "namespace_id": "1001", "simple": { "limit": 5, "period": 60 } },
    { "name": "API_LIMITER",   "namespace_id": "1002", "simple": { "limit": 60, "period": 60 } }
  ],
  "observability": { "enabled": true },
  "vars": { "APP_URL": "https://com-trua.comnhaminh.workers.dev", "SUPABASE_URL": "", "SHOP_ACCOUNT_NO": "" }
}
```

**Xong khi:** mở URL production thấy trang trống của app, `GET /api/health` trả `{ ok: true }`, push lên `main` tự deploy.

### Phase 2 — Database & đăng nhập

- [x] Apply `001_init.sql`, `002_dish_tag.sql`, `003_service_fee.sql`, `004_public_menu.sql`; viết `seed.sql`; chạy `supabase/tests/10_scenarios.sql` trên DB local — tất cả `OK`.
- [x] Bật Google provider; **modal/sheet đăng nhập** + `/auth/callback` (mục 9, 15.1) — giao diện tạm, Phase 3 mới làm đẹp; route guard; middleware `auth`, `admin` ở Worker.
- [x] Generate type: `supabase gen types typescript` → `src/shared/db.types.ts`.

**Xong khi:** login bằng @ticketbox.vn được, gmail bị chặn; user thường vào `/admin` bị đẩy ra; Worker từ chối request không có token.

### Phase 3 — Design system

- [x] Tokens + font (`@fontsource`), `index.css` như mục 14.3, theme lại shadcn.
- [x] Màn chờ toàn trang, skeleton, thanh chuyển trang, nút đang xử lý (mục 15.10); modal đăng nhập đúng design.
- [x] Component brand (mục 14.4) và component cơ bản: `Button` (primary son / ink / outline / text), `Chip`, `Seal`, `Stepper`, `Card` viền mực, `Input`, Toast (Sonner) theo 5 loại, Dialog/AlertDialog/Sheet đã chỉnh theme.
- [x] Trang `/dev/kitchen-sink` (chỉ bật ở DEV) hiển thị toàn bộ để so với `docs/design/ThongBao.dc.html`.

**Xong khi:** kitchen-sink khớp mockup về màu, chữ, viền, bóng.

### Phase 4 — Admin: món & menu ngày

- [x] `/admin/menu`: thư viện món, menu theo ngày, copy menu hôm trước, bật/tắt, số suất.
- [x] API `publish`, `close` (migration 007, 008).
- [ ] Discord "mâm đã mở": code đã xong, chưa có webhook nên đang tự bỏ qua. Baro để sau (28/11/2026); cần `DISCORD_WEBHOOK_PUBLIC` (`wrangler secret put`).
- [x] `/admin/settings`.

**Xong khi:** Baro tạo và publish được menu trong < 3 phút, kênh `#com-trua` nhận tin đúng mẫu.

### Phase 5 — Mâm hôm nay (người dùng)

- [x] Trang `/` đủ các trạng thái (mục 15.2), desktop + mobile, giỏ Zustand; luồng chưa đăng nhập → modal → tự đặt đơn sau khi đăng nhập.
- [x] `POST /api/orders` + rate limit + idempotency + ánh xạ lỗi.
- [x] Dialog "còn đơn chờ", "món vừa hết".
- [x] Ghi chú từ Phase 4: nối `API_LIMITER` cho cả `/api/admin/*` (hiện chưa nối); trang người dùng coi menu là đã chốt khi `closes_at <= now`, vì tới Phase 9 mới có cron đổi `status` sang `closed` (Chốt sớm chỉ dời `closes_at`).
- [x] Làm sớm (Baro duyệt 28/11/2026): cron chạy `expire_overdue_orders()`; `POST /api/orders/:id/cancel` cho nút "Hủy đơn cũ"; trang `/orders/:id/pay` tạm (mã đơn, món, tổng, hạn thanh toán), Phase 6 thay bằng QR.
- Idempotency key của giỏ đổi mỗi khi mâm hoặc ghi chú đổi (review Phase 5): lần đặt trước mất phản hồi thì đặt lại với mâm khác không bị trả về đơn cũ; DB trả lại đơn cũ đã hết hạn/bị hủy thì FE lấy key mới và đặt lại một lần.

**Xong khi:** đặt được đơn, chuyển sang trang thanh toán; các tình huống lỗi hiển thị đúng mục 10.

### Phase 6 — Thanh toán & thành công

- [x] Trang thanh toán (mục 15.3) với VietQR, nút chép, đồng hồ, Realtime + polling.
- [x] Webhook SePay (mục 11.2), Discord admin khi có tiền (chưa có webhook Discord thì tự bỏ qua).
- [x] Trang thành công (mục 15.4).
- [x] Làm thêm sau review: migration `009` (khớp mã đơn chắc hơn), `010` (hạn thanh toán theo giờ ngân hàng; đơn quá hạn của chính mình hết hạn khi đặt đơn mới); CSP và header bảo mật (`public/_headers`, `secureHeaders` cho API); trang thanh toán theo dõi thêm 10 phút sau hạn.
- [ ] Thử trên production bằng `scripts/sepay-simulate.mjs` (thay cho SePay CLI/sandbox: giao dịch sandbox mang số tài khoản sandbox nên webhook production bỏ qua). Chờ Baro cấu hình SePay, `SEPAY_WEBHOOK_SECRET` và tài khoản trong Cài đặt (Baro để sau, 28/11/2026).

**Xong khi:** giả lập chuyển đủ → tự sang thành công ≤5s; chuyển thiếu → "còn thiếu"; webhook gửi lại không tạo trùng.

### Phase 7 — Đơn của tôi & hủy/hoàn

- [x] `/my-orders`, form tài khoản nhận hoàn, luồng hủy (2 dialog), hiển thị trạng thái hoàn.
- [x] Làm thêm sau review: migration `011` (CHECK tài khoản nhận hoàn; lưu tài khoản thì điền vào các dòng hoàn còn chờ chưa có tài khoản; `cancel_order` khoá dòng đơn); bấm "Hủy đơn" thì tải lại đơn và tài khoản rồi mới chọn hộp; danh sách tự tải lại mỗi 15 giây khi còn đơn chờ; nhắc lưu tài khoản khi đang có tiền chờ hoàn; zod `jitless` để CSP không báo vi phạm.
- [ ] Thử hủy đơn **đã trả** trên production: chờ Baro cấu hình SePay (Phase 6). Hủy đơn chưa trả thử được ngay.

**Xong khi:** hủy trước 10:00 trả suất về menu; đơn đã trả tạo dòng hoàn tiền có đủ thông tin nhận.

### Phase 8 — Admin: vận hành

- [x] `/admin/orders` 4 tab (mục 15.7), QR hoàn tiền, gán giao dịch, admin hủy đơn, "Cơm đã tới". Thêm nút "Bỏ qua" giao dịch (Baro duyệt 28/11/2026). Migration 012 đã lên prod.
- [x] Ghi chú từ review bảo mật Phase 6: giao dịch có `sepay_id < 0` là giả lập (`scripts/sepay-simulate.mjs`); tab "Cần hoàn tiền" và "Giao dịch chưa khớp" phải đánh dấu rõ "Giả lập" để không chuyển hoàn tiền thật cho tiền giả. Dòng hoàn giả lập không có QR, tài khoản hay nội dung chuyển khoản; đơn giả lập không tính vào tin gửi quán.

**Xong khi:** một ngày vận hành thử chỉ cần dùng app (không mở Supabase dashboard).

### Phase 9 — Cron & đối soát

- [x] `scheduled()` theo mục 12; Discord 9:45 / chốt / tổng hợp gửi quán; đối soát SePay API. Nhắc chốt bám giờ chốt thật (5–15 phút trước), không cố định 09:45. Migration 013.
- [x] Tin `#com-admin` "↩️ Cần hoàn ..." (mục 13), dời từ Phase 8: dòng hoàn sinh ở nhiều chỗ trong database (webhook tiền về muộn/trùng/thừa, người dùng hủy, admin hủy, cron hết hạn khi chuyển thiếu) nên cron gửi gộp các dòng hoàn mới thay vì gắn vào từng đường. Trước đó admin xem số việc tồn ở thanh bên.
- [x] Đối soát **bắt buộc có trước go-live** (review bảo mật Phase 6), phương án B (đọc mọi tài khoản, cảnh báo tiền mang mã đơn vào tài khoản khác Cài đặt). Còn phải chạy thử thật theo "Xong khi" sau khi đặt `SEPAY_API_TOKEN` và webhook Discord: webhook có vài đường làm mất giao dịch thật mà không ghi gì (Cài đặt gõ sai số tài khoản → bị bỏ qua và đã trả thành công cho SePay; payload đã ký nhưng sai dạng → 400; SePay hết lượt gửi lại). Đối soát so giao dịch tiền vào của tài khoản quán trên SePay API với `bank_transactions` và bù phần thiếu.

**Xong khi:** đặt `closes_at` về quá khứ → trong ≤5 phút menu chốt, tin Discord đúng; xoá 1 dòng `bank_transactions` → cron đối soát bù lại.

Cách thử phần đối soát (Baro duyệt 28/11/2026): **không** xoá dòng đã khớp đơn, vì bù lại sẽ thành "chuyển trùng" và tạo dòng hoàn nhầm.

1. Chuyển thật một khoản nhỏ không ghi mã đơn.
2. Xoá dòng đó.
3. Trong ≤ 15 phút cron phải bù lại.
4. Dọn bằng nút "Bỏ qua".

Lần thử này cũng cho biết id của SePay API có trùng id của webhook không. Nếu khác, cron chỉ ghi log "nghi trùng" chứ không ghi đè.

**Đã kiểm chứng bằng tiền thật ngày 30/11/2026** (VietinBank cá nhân):

- Đơn `CMAS2LQT` 49.000đ: webhook ghi vào app 2 giây sau khi ngân hàng ghi nhận, khớp đúng đơn.
- Khoản 2.000đ chuyển thử trước khi có webhook được cron đối soát lúc 08:30 tự bù (`no_order`, nguồn `reconcile`), đúng tiêu chí "Xong khi" phần đối soát.
- Cùng lượt đó, khoản 49.000đ không bị ghi lần hai và không sinh dòng nghi trùng: **id của SePay API trùng id của webhook**.
- Nội dung VietinBank đẩy về có dạng `<mã ngân hàng> SEVQR CMxxxxxx FT…`: ngân hàng tự chèn mã của nó trước và sau, mã đơn vẫn được tách đúng.

### Phase 10 — Hoàn thiện & go-live

- [x] Devtools guard, error boundary, trang 404, kiểm tra trợ năng (bàn phím, `aria-label`, tương phản).
  - Chống DevTools đã viết sẵn, chỉ bật khi đặt `VITE_DDT_MD5` (mục 16).
  - Có trang 404 cho người dùng và cho admin, và `AppErrorBoundary` bọc cả app.
  - Quét axe (WCAG 2.1 AA) và kiểm tra bàn phím chạy trong bộ e2e. Đã sửa tên nút giỏ hàng trên mobile và vòng focus của khung tab ở `/admin/orders`.
- [x] GitHub Actions backup (mục 19), Playwright e2e (mục 18).
  - Workflow backup đã viết sẵn; thêm 2 secret là chạy (khuyên dùng một role database chỉ đọc).
  - E2E: `npm run e2e`, 34 kịch bản × desktop và mobile, chạy khoảng 30 giây.
- [x] Giảm bundle trang chủ: sau Phase 5 là ~241 kB gzip (trước Phase 5 ~224 kB), vượt ngân sách 150 kB của trang đầu. Xem phần nào nặng (supabase-js, react-dom, base-ui...), tách tải riêng những gì trang chủ chưa cần ngay.
  - Phase 10 đưa về **205 kB** gzip (từ 243,7 kB). Cách làm:
    - client Supabase dựng từ `auth-js` và `postgrest-js`, bỏ Storage và Functions;
    - Realtime, toast (sonner), hộp đăng nhập và chống DevTools tải riêng.
  - Còn lại chủ yếu là react-dom (~62 kB), auth-js (~30 kB), react-router (~29 kB), base-ui (~17 kB). Muốn xuống 150 kB phải đổi thư viện nền, nên chưa làm; Baro quyết có nới ngân sách không.
- [x] Giao dịch nghi trùng xử lý trong app (migration 014, Baro duyệt 29/11/2026): "Ghi nhận" và "Bỏ qua" đều bắt buộc lý do, và lưu admin đã bấm (review Phase 10).
- [ ] Chạy thử 2–3 người với tiền thật số nhỏ, thử 2–3 app ngân hàng khác nhau (nội dung CK không bị cắt).
  - 30/11/2026: Baro đã trả thành công một đơn thật qua VietinBank (xem Phase 9).
  - Đăng nhập Google đang ở chế độ Testing, chỉ test user vào được. Baro chọn **Publish app** (30/11/2026); trang `/privacy` đã thêm cho Branding.
  - Còn phải làm: điền trang Branding trên Google Auth Platform, rồi bấm Publish app.
- [ ] Mở cho cả nhóm.

### Phase 11 — Quán báo hết món: đổi món cho người đặt

Sau khi chốt và gửi quán, có món hết, admin phải đổi sang món khác. Hiện chỉ có cách hủy cả đơn rồi hoàn tiền.

Baro chốt ngày 30/11/2026:

- Admin đổi luôn rồi báo người đặt. Người đặt không phải xác nhận.
- **Không tính chênh lệch giá.** Tiền đơn giữ nguyên, dòng món sau khi đổi giữ giá người đặt đã trả.
- Món thay lấy từ thực đơn hôm nay, hoặc từ danh mục món.
  - Món ngoài thực đơn được thêm vào thực đơn hôm nay ở dạng ẩn (người khác không đặt được), giá mặc định của món.
- Giao diện: Claude làm theo design hiện có, gửi ảnh chụp để duyệt.

Baro thu gọn phạm vi ngày 30/11/2026: "đổi món trên đơn hàng của user và cập nhật lại là được". Bản này chỉ làm đổi món trên từng đơn.

Thiết kế (migration 016, sau 015 bảo mật):

- **`order_items`:**
  - có id riêng làm khoá chính, vì một đơn có thể có hai dòng cùng món khác giá (VD Gà 42K đặt sẵn, cộng Gà giữ giá 45K của Cá đã hết);
  - thêm cột `swapped_from` (tên món gốc lúc đặt), `swap_note` (lời nhắn cho người đặt), `swapped_at`, `swapped_by`.
- **`release_quota`:** gom số suất theo món trước khi trả, vì đơn có thể có hai dòng cùng món.
- **RPC `admin_swap_order_item`** (Worker gọi, `p_admin_id` lấy từ JWT):
  - đổi được một phần số suất của một dòng;
  - đơn phải `paid` hoặc `pending_payment`, và cơm chưa giao;
  - chuyển `taken` sang món thay; món thay hết suất thì nới quota (quán đã xác nhận);
  - dòng mới giữ giá cũ; gộp vào dòng sẵn có cùng món, cùng giá, cùng món gốc;
  - đổi về đúng món gốc thì bỏ đánh dấu "đã đổi";
  - cập nhật `orders.items_changed_at` để Realtime báo người đặt và trang admin.
- **Worker:** `POST /api/admin/orders/:id/swap` (mục 10).

Để sau, khi cần:

- "Báo hết" một món ở tab Gửi quán, đổi hàng loạt và tắt món đó.
- "Bỏ món, hoàn tiền" khi không có món thay (giờ dùng "Hủy đơn").
- Banner "Món của bạn đã được đổi".

Việc:

- [x] Migration 016, SQL test mục 19 trong `10_scenarios.sql`: đổi một phần, gộp dòng, đổi về món gốc, món ngoài thực đơn, nới quota, các trường hợp bị chặn, hủy đơn đã đổi trả đủ suất, quyền gọi hàm.
- [x] Worker route, schema zod dùng chung, mã lỗi, test.
- [x] Admin, tab Phát cơm:
  - nút "Đổi món" và hộp đổi món;
  - nhãn "Đã đổi" trên dòng món.
  - Món chỉ để đổi món: không hiện ở trang chủ, không chép sang menu ngày sau, có nhãn trong trình sửa menu (review 30/11).
- [x] Người đặt: dòng món ghi "đổi từ …" kèm lời nhắn, trong "Đơn của tôi" và trang đơn. "Đơn của tôi" tự cập nhật qua Realtime.
- [x] E2E và axe, typecheck, lint, test xanh, ảnh chụp cho Baro duyệt (Baro duyệt 30/11).
- [x] Đẩy migration 016 lên prod (30/11), rồi mới deploy code.

### Phase 12 — Tối ưu dung lượng và sao lưu ra Google Sheet

Gói Free của Supabase giới hạn database 500 MB; tiêu chí vẫn là miễn phí.

Đo trên prod ngày 30/11/2026:

- Cả database 13 MB, trong đó 10 MB là catalog của Postgres (cố định), Auth 1,5 MB, dữ liệu app 560 KB.
- Một đơn (kèm món, giao dịch, index) khoảng 3 KB. Khoảng 15 đơn/ngày thì cả năm tăng 15–20 MB.
- Kết luận: 500 MB đủ hơn 20 năm. Không xoá hay nén dữ liệu (thêm rủi ro mà gần như không tiết kiệm được gì).

Baro chốt cùng ngày:

- Google Sheet **chỉ là bản sao lưu**, DB giữ nguyên.
- Worker tự ghi bằng service account Google, miễn phí.
- Sheet có đơn (mỗi món một dòng), giao dịch (không có payload gốc của SePay), hoàn tiền (số tài khoản chỉ còn 4 số cuối).

Thiết kế:

- Migration 017:
  - bảng `sheet_backups` ghi ngày cuối đã ghi của từng loại (lỡ một đêm thì đêm sau ghi bù);
  - các hàm chỉ đọc `sheet_order_rows`, `sheet_transaction_rows`, `sheet_refund_rows`, `database_size_bytes`, cùng `mark_sheet_backup`, chỉ service role gọi được.
- Cron, trong giờ 2:00–2:59 sáng giờ VN (`src/worker/services/sheets-backup.ts`), ghi các ngày tới hết hôm qua:
  - hôm qua lúc đó đã trọn, kể cả giao dịch 23:xx và giao dịch đối soát tìm lại muộn (review 30/11);
  - đã ghi xong thì các lượt sau trong giờ đó không gọi Google; lượt lỗi thì lượt sau thử lại;
  - lấy token bằng JWT ký RS256 (`jose`);
  - tạo tab còn thiếu (Đơn, Giao dịch, Hoàn tiền, Tình trạng);
  - ghi thêm dòng của các ngày chưa ghi, rồi mới đánh dấu ngày đó là đã ghi;
  - ghi dạng RAW nên chữ người dùng gõ không thành công thức;
  - ghi bù tối đa 7 ngày mỗi lượt (gói Free của Workers cho 50 lần gọi ra ngoài mỗi lượt).
- Tab "Tình trạng": mỗi ngày một dòng dung lượng DB. Quá 400 MB thì báo admin qua log và Discord `#com-admin`.
- Hoàn tiền ghi lúc đã chuyển xong (trạng thái cuối). Đơn và giao dịch là ảnh chụp lúc 2:00 sáng hôm sau.
- Trang Quyền riêng tư thêm Google Sheets vào mục "Lưu ở đâu".

Baro làm tay (Claude hướng dẫn):

- [ ] Google Cloud (project đang dùng cho đăng nhập):
  - bật "Google Sheets API";
  - tạo service account `com-trua-sheets` (không cần quyền nào), tạo key JSON.
- [ ] Tạo Google Sheet "Cơm Trưa · Sao lưu", Share cho email của service account với quyền Editor.
- [ ] `npx wrangler secret put GOOGLE_SHEETS_SA_KEY < key.json`, rồi xoá file key. `npx wrangler secret put GOOGLE_SHEETS_ID` (đoạn id trong link của Sheet).

Việc:

- [x] Migration 017, SQL test mục 20.
- [x] Worker: client Google Sheets, bước sao lưu trong cron, test (token ký đúng, tab, RAW, không đánh dấu khi ghi lỗi, ghi bù, cảnh báo 400 MB).
- [x] Trang Quyền riêng tư.
- [x] Đẩy migration 017 lên prod (30/11), deploy code.
- [ ] Baro đặt secret `GOOGLE_SHEETS_SA_KEY`, `GOOGLE_SHEETS_ID`; sáng hôm sau xem Sheet có đủ 4 tab và các ngày từ 27/11 (ghi bù 7 ngày mỗi đêm).

---

## 18. Kiểm thử

- **DB:** `supabase/tests/10_scenarios.sql` (chặn domain, giờ chốt VN, hết suất, idempotency, 1 đơn chờ, thiếu → đủ, webhook trùng, trả 2 lần, tiền về muộn, giao dịch không khớp, hủy cần TK nhận hoàn, trả suất, RLS, chốt mâm). Trên Supabase local không cần file stub `00_postgres_stub.sql`.
- **Unit (Vitest):** `verifyHmac`, tiện ích giờ VN (đếm ngược, cửa sổ 09:45), ánh xạ lỗi, `vietQrUrl`, logic giỏ (giới hạn 10 suất).
- **E2E (Playwright):** đăng nhập (dùng session test), đặt đơn → webhook tự ký → trang thành công; chuyển thiếu; hết hạn; hủy + hoàn; admin publish → người dùng thấy menu.
  - Cách làm ở Phase 10 (Baro chọn phương án A): chạy trên bản build production với CSP thật. Supabase (REST, auth, Realtime) và Worker là giả lập trong `e2e/fixtures/`. Không cần Docker, kết quả ổn định.
  - Logic thật của database và Worker do test SQL và Vitest lo.
  - Mỗi kịch bản quét axe và hỏng ngay khi có lỗi JS hoặc vi phạm CSP. Kịch bản đặt đơn kiểm tra mọi request REST gửi kèm đúng token của người dùng.
  - Chạy: `npm run e2e`. Trên CI cần `npx playwright install --with-deps chromium` trước.
- **Thủ công trước go-live:** chuyển khoản thật số nhỏ; kiểm tra tin Discord; xem trên iPhone + Android + desktop.

---

## 19. Vận hành & chi phí

**Backup hằng đêm** — `.github/workflows/db-backup.yml`:

```yaml
name: db-backup
on:
  schedule: [{ cron: "0 17 * * *" }]   # 00:00 giờ VN
  workflow_dispatch:
jobs:
  dump:
    runs-on: ubuntu-latest
    steps:
      - uses: supabase/setup-cli@v1
      - run: |
          supabase db dump --db-url "$SUPABASE_DB_URL" -f schema.sql
          supabase db dump --db-url "$SUPABASE_DB_URL" --data-only -f data.sql
          tar czf backup.tgz schema.sql data.sql
          gpg --batch --yes --passphrase "$BACKUP_PASSPHRASE" -c backup.tgz
        env:
          SUPABASE_DB_URL: ${{ secrets.SUPABASE_DB_URL }}
          BACKUP_PASSPHRASE: ${{ secrets.BACKUP_PASSPHRASE }}
      - uses: actions/upload-artifact@v4
        with: { name: "db-${{ github.run_id }}", path: backup.tgz.gpg, retention-days: 30 }
```

Dữ liệu có email và số tài khoản của đồng nghiệp nên **bắt buộc mã hoá** trước khi lưu.

Bản thật ở Phase 10 (`.github/workflows/db-backup.yml`) khác bản phác trên:

- Dùng Supabase CLI đúng phiên bản trong `package-lock.json` (3.4.0). CLI 3.x đổi cú pháp: `--remote=<url>` thay cho `--db-url`.
- Các action ghim đúng phiên bản: checkout v7.0.1, setup-node v7.1.0, upload-artifact v7.0.2.
- Mật khẩu mã hoá đưa vào `gpg` qua stdin, không nằm trên dòng lệnh.
- Chưa đặt 2 secret `SUPABASE_DB_URL` và `BACKUP_PASSPHRASE` thì workflow báo "bỏ qua" chứ không lỗi đỏ mỗi đêm.

**Một môi trường duy nhất** (để tiết kiệm công sức): 1 Supabase project `com-trua`, 1 Worker `com-trua`, 1 tài khoản SePay.

- Dev ở máy: ưu tiên `supabase start` (DB local, cần Docker) để không đụng dữ liệu thật. Không có Docker thì trỏ thẳng vào project thật, nhưng chỉ thoải mái **trước go-live**.
- Trong lúc phát triển, đặt `DISCORD_WEBHOOK_PUBLIC` và `DISCORD_WEBHOOK_ADMIN` trỏ vào một kênh test (VD `#com-test`) để tin thử không lọt vào `#com-trua`.
- Trước khi mở cho mọi người: xoá dữ liệu thử (`orders`, `order_items`, `bank_transactions`, `refunds`, `daily_menus`), đổi webhook Discord về kênh thật.
- Sau go-live: migration chạy thử trên DB local trước; deploy ngoài khung 08:00–12:00; test thanh toán thật chỉ với số tiền nhỏ.

**Theo dõi:** Workers Logs (bật `observability`), tab Giao dịch của SePay, số giao dịch SePay đã dùng trong tháng.

**Chi phí**

| Hạng mục | Chi phí |
|---|---|
| Cloudflare Workers, Workers Builds | 0đ |
| Supabase | 0đ (chưa cần Pro) |
| GitHub, Google OAuth, Discord, VietQR Quick Link | 0đ |
| SePay | 0đ nếu ≤ 50 giao dịch tiền vào/tháng; ~220 giao dịch/tháng thì từ ~120.000đ/tháng (gói Startup 180 GD + phí vượt). Bù bằng phí dịch vụ mỗi đơn (mục 2), mặc định chưa thu |
| Tài khoản ngân hàng | Thường 0đ; tắt SMS Banking |
| Domain | 0đ khi dùng `*.workers.dev` |

---

## 20. Câu hỏi mở

| # | Câu hỏi | Ai trả lời | Chặn việc? |
|---|---|---|---|
| 1 | Ngân hàng nào cho tài khoản nhận tiền? (ảnh hưởng luật nội dung CK, BIN) | Baro | Chặn Phase 6 |

**Đã chốt (28/11/2026)**

| # | Câu hỏi | Trả lời |
|---|---|---|
| 2 | Giờ giao cơm cố định hay đổi theo ngày? | Cố định **12:00** mỗi ngày (mục 2.2) |
| 3 | Có hiển thị tên quán trên trang không? | **Không** |
| 4 | Workspace công ty có chặn OAuth app ngoài không? | Không chặn: đã đăng nhập được bằng mail @ticketbox.vn trên production |
| 5 | Có cần mockup Đơn của tôi / Admin trước khi code không? | **Có.** Đã có đủ: `DonCuaToi`, `DonCuaToiMobile`, `AdminMenu`, `AdminDonHang`, `AdminCaiDat` |
| 6 | Hủy đơn có hoàn cả phí dịch vụ không? | **Không hoàn phí** khi người đặt tự hủy hoặc chuyển thiếu rồi hết hạn; **admin hủy thì hoàn cả phí** (mục 2.2, migration 006) |
| 7 | Subdomain `comnhaminh` còn trống không? | Dùng được: app đang chạy ở `com-trua.comnhaminh.workers.dev` |
