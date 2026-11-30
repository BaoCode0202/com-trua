# Bảo mật database: kết quả kiểm tra và việc cần làm

Kiểm tra ngày 30/11/2026, trên prod (chỉ đọc cấu hình, không đọc dữ liệu người dùng) và trên DB local (thử tấn công thật). Phần sửa được bằng SQL là migration `015_security_hardening.sql`; test hồi quy ở `supabase/tests/20_security.sql`.

## Kẻ tấn công được giả định

1. **Người ngoài:** có anon key và URL Supabase. Hai thứ này nằm sẵn trong code trang web, nên ai cũng gọi thẳng được REST, RPC, Realtime và Auth.
2. **Nhân viên đăng nhập được:** có JWT hợp lệ, gọi thẳng Supabase mà không qua giao diện hay Worker.

## Đã chặn (thử thật, đều thất bại)

- Anon không đọc được đơn, profile, hoàn tiền, giao dịch. Của `settings`, anon chỉ đọc được 7 cột công khai, và không gọi được RPC nào.
- Nhân viên chỉ thấy đơn, profile và khoản hoàn của mình. Nhân viên không thể:
  - tự nâng lên admin;
  - tự đánh dấu đơn đã trả, sửa tiền hay số suất;
  - ghi giao dịch ngân hàng giả;
  - sửa cài đặt;
  - gọi các hàm nghiệp vụ.
- Realtime INSERT/UPDATE chỉ tới chủ đơn và admin.
- pg_graphql không cài; không có Storage, Edge Functions hay Vault.
- Prod khớp hoàn toàn với migration 001–014, không có object nào tạo tay trên dashboard.
- Prod chỉ bật đăng nhập Google; Email, số điện thoại và ẩn danh đều tắt (kiểm tra qua `/auth/v1/settings`).

## Migration 015 sửa gì

| Mã | Mức | Vấn đề | Cách sửa |
|---|---|---|---|
| F-01 | HIGH nếu bật Email | Trigger đăng ký chỉ kiểm tra đuôi email, không kiểm tra cách đăng nhập. Nếu ai đó bật Email provider mà tắt xác nhận email, người ngoài tự đăng ký được dưới tên bất kỳ @ticketbox.vn. | Trigger chỉ nhận Google; regex chặt hơn; tên tối đa 100 ký tự. |
| F-02 | MEDIUM | RLS chỉ nhìn `auth.uid()`. Phiên đổi sang email ngoài công ty vẫn đọc được dữ liệu. | Policy restrictive `*_company_only` trên mọi bảng: phiên phải là Google @ticketbox.vn. Trigger chặn đổi email sang địa chỉ ngoài công ty. |
| F-03 | MEDIUM | Một request lồng `select=` nhiều tầng có thể làm treo API. Hôm nay chưa sao, khoảng 30 ngày dữ liệu nữa thì tới ngưỡng. | `authenticated` statement_timeout 3s (giảm thiệt hại, chưa hết hẳn). |
| F-04 | MEDIUM | Mặc định của Supabase mở mọi bảng và hàm **mới** cho nhân viên, hàm mới anon cũng gọi được. | Thu quyền mặc định; bảng mới phải grant tường minh (CLAUDE.md quy tắc 4). |
| F-05 | LOW | `authenticated` có TRUNCATE và các quyền thừa trên nhiều bảng. | Thu hết, grant lại đúng danh sách app dùng. |
| F-06 | MEDIUM | Admin đổi tài khoản ngân hàng nhận tiền mà không để lại dấu vết. | Bảng `settings_audit` ghi ai đổi, giá trị trước và sau. |
| F-07, F-08 | LOW | `search_path` của hàm; policy và index chưa tối ưu. | Ghim `search_path`; viết lại policy; thêm index cho khoá ngoại. |

**Nếu 015 làm người dùng thật không vào được** (chưa thấy trên local), vào SQL editor gỡ riêng phần policy:

```sql
create or replace function public.is_company_session() returns boolean language sql as 'select true';
```

## Việc Baro làm trên dashboard

Theo thứ tự ưu tiên. Tên menu có thể đổi theo phiên bản; tìm theo chữ trong ngoặc kép.

**Supabase**

- [x] Authentication > Sign In / Providers: **Email tắt**, Phone tắt, "Allow anonymous sign-ins" tắt. Đã kiểm tra 30/11. Nếu sau này bật Email thì "Confirm email" phải bật.
- [ ] Providers > Google: "Skip nonce check" tắt, "Allow users without an email" tắt.
- [ ] Authentication > URL Configuration:
  - Site URL là `https://com-trua.comnhaminh.workers.dev`;
  - Redirect URLs chỉ có `.../auth/callback` của app, không có `**`.
- [ ] Project Settings > Data API:
  - "Exposed schemas" chỉ để `public` (bỏ `graphql_public`);
  - "Max rows" khoảng 500.
- [ ] Project Settings > Database > SSL Configuration: "Enforce SSL on incoming connections" bật.
- [ ] Realtime > Settings: hạ giới hạn client, event và join về mức hợp với 10–50 người. Không đổi "Allow public access" khi chưa thử trang thanh toán.
- [ ] Tài khoản Supabase: bật MFA (Account Preferences > Security), xoá Access Token cũ. Organization > Team: bỏ người không cần.
- [ ] Sau này: Project Settings > API Keys > tắt "Legacy API Keys". Làm khi Worker đã dùng key `sb_secret_…`, và phải thử lại app ngay sau khi tắt.

**Google**

- [ ] Nếu project Google Cloud nằm trong tổ chức Workspace ticketbox.vn: đổi OAuth consent screen sang **Internal**. Khi đó chỉ tài khoản công ty mới đăng nhập được, không cần Publish app. Nếu là External + Published thì trigger trong DB là lớp chặn duy nhất (015 đã làm chặt).
- [ ] Bật xác minh 2 bước cho tài khoản admin. Tài khoản này đổi được số tài khoản nhận tiền.

**GitHub và Cloudflare**

- [ ] Bật 2FA cho GitHub và Cloudflare.
- [ ] GitHub > Settings > Code security: bật Secret scanning, Push protection, Dependabot alerts.
- [ ] Ruleset cho `main`: chặn force push và xoá nhánh. Push `main` là tự deploy Worker, Worker giữ service key.

## Khi có người nghỉ việc

Xoá khỏi Google Workspace **không** đăng xuất họ khỏi app (refresh token vẫn dùng được).

1. Supabase > Authentication > Users > người đó > **Ban user**. **Đừng Delete**: xoá sẽ lỗi với người đã có đơn (khoá ngoại).
   - Cách bằng SQL:

     ```sql
     update auth.users set banned_until = 'infinity' where email = 'x@ticketbox.vn';
     delete from auth.sessions where user_id = (select id from auth.users where email = 'x@ticketbox.vn');
     ```

2. Nếu người đó là admin: `update profiles set role = 'user' where email = 'x@ticketbox.vn';`
3. Worker từ chối người đó ngay. PostgREST và Realtime từ chối trong tối đa 1 giờ, khi access token cũ hết hạn.

## Backup (khi bật workflow `db-backup.yml`)

- **Không dùng mật khẩu `postgres` cho CI.** Tạo role chỉ đọc trong SQL editor:

  ```sql
  create role backup_ro login password '<mật khẩu ngẫu nhiên>' bypassrls;
  grant pg_read_all_data to backup_ro;
  alter role backup_ro connection limit 2;
  ```

  Cần `bypassrls`: thiếu nó thì pg_dump lỗi, hoặc âm thầm chỉ dump những dòng role thấy được.
- **Kết nối:** dùng chuỗi **Session pooler** (port 5432, user `backup_ro.<project-ref>`, `sslmode=require`). Runner GitHub chỉ có IPv4. Transaction pooler (6543) làm hỏng pg_dump.
- **Workflow cần sửa trước khi bật** (Claude làm khi Baro bật backup):
  - không dump các bảng token: `auth.refresh_tokens`, `auth.sessions`, `auth.one_time_tokens`, `auth.flow_state`, `auth.mfa_challenges`;
  - mã hoá bằng public key, giữ private key ngoài GitHub;
  - chạy theo lịch mà thiếu secret thì báo đỏ, không chỉ cảnh báo;
  - ép SSL;
  - dùng pg_dump 17.
- Mỗi tháng thử khôi phục một bản vào DB local một lần. Đổi mật khẩu `backup_ro` 6 tháng một lần.

## Sao lưu ra Google Sheet (Phase 12)

- Service account chỉ cần được share đúng một Sheet, không cần quyền IAM nào trong project.
- Khoá JSON chỉ nằm trong `wrangler secret` (`GOOGLE_SHEETS_SA_KEY`). Xoá file đã tải về sau khi đặt secret, không dán vào chat hay commit. Lộ khoá thì vào IAM > Service Accounts > Keys, xoá khoá cũ, tạo khoá mới, đặt lại secret.
- Sheet chỉ share cho Baro và email service account. Không bật "Anyone with the link".
- Sheet không có số tài khoản đầy đủ (chỉ 4 số cuối) và không có payload gốc của SePay.
- Dữ liệu ghi dạng RAW: trong Google Sheets, tên, ghi chú, nội dung chuyển khoản mở đầu bằng "=" vẫn chỉ là chữ, không chạy công thức.
- **Lưu ý khi tải về:** nếu "Tải xuống > CSV" rồi mở bằng Excel, ô do người dùng gõ mở đầu bằng `=`, `+`, `-`, `@` có thể bị Excel coi là công thức. Muốn mở bằng Excel thì tải dạng `.xlsx` (Excel giữ đó là chữ), hoặc nhập CSV qua Data > From Text và chọn cột là Text.

## Còn mở

- **F-03 chưa hết hẳn:** muốn chặn hẳn thì cho nhân viên đọc qua Worker (đã có rate limit), hoặc đặt rate limit hay WAF trước Data API.
- **F-09:** Realtime DELETE gửi khóa chính của dòng bị xoá tới mọi subscriber. App không xoá đơn, hoàn tiền hay giao dịch nên không lộ gì.
- Settings công khai cho nhân viên (cần cho QR) là đúng thiết kế.
