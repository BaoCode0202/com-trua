# Sơ đồ kiến trúc Cơm Trưa nhà mình

Các sơ đồ vẽ theo **code** ở commit `683bb3b` (không theo `docs/PLAN.md`). Mỗi ô có nút xem nguồn trỏ về đúng file và dòng code ở commit đó.

| Sơ đồ | Trả lời câu hỏi |
| --- | --- |
| [Toàn hệ thống](system.architecture.html) | Hệ thống gồm những phần nào, ai gọi ai, và ranh giới tin cậy nằm ở đâu (trình duyệt đọc qua RLS, ghi đơn qua Worker bằng service role)? |
| [Đặt đơn và thanh toán](order-payment.sequence.html) | Từ lúc bấm "Đặt cơm thôi!" tới trang thành công, các bên gửi gì cho nhau, và webhook SePay trả lời gì khi bị từ chối hay lỗi? |
| [Vòng đời đơn hàng](order.lifecycle.html) | `orders.status` đi qua những trạng thái nào, và ai (người đặt, admin, cron, tiền vào, trigger) làm nó đổi? |
| [Một lượt cron](cron.workflow.html) | Mỗi 5 phút Worker làm những bước gì, theo thứ tự nào, và khi chưa có hoặc lỗi webhook Discord thì "claim / trả lại" ra sao? |
| [Cơ sở dữ liệu](database.erd.html) | Schema `public` sau migration 014 có những bảng, cột, khoá nào, chia theo nhóm nghiệp vụ ra sao? |

Sơ đồ toàn hệ thống là trang gốc: bấm vào ô `/api/webhooks/sepay`, `scheduled() cron */5`, `Hàm RPC nghiệp vụ` hoặc `Postgres: bảng + RLS` để sang sơ đồ chi tiết. Ô `/api/orders` dẫn tới hai sơ đồ: bấm để xem danh sách, bấm đúp để mở sơ đồ đầu tiên. Nút "Back to parent" ở sơ đồ con để quay lại.

## Cách mở

Mở thẳng file `.html` bằng trình duyệt (bấm đúp, hoặc `open docs/architecture/system.architecture.html` trên macOS). Không cần mạng, không cần chạy server.

Trong trang: di chuột hoặc bấm vào một ô để xem giải thích và nguồn code; nút Light/Dark đổi giao diện; Export lưu ảnh PNG/SVG. Chữ của khung điều khiển (Legend, Export, Back to parent…) là tiếng Anh vì Archify chưa có bản dịch tiếng Việt; nội dung sơ đồ là tiếng Việt.

## Vẽ lại sau khi code đổi

File `.json` là **nguồn để sửa**. File `.html` do Archify sinh ra, đừng sửa tay. File `*.delivery.json` là biên nhận Archify ghi cạnh HTML (mã băm của JSON và HTML vừa giao); nó chứa đường dẫn tuyệt đối trên máy đã vẽ nên không commit (đã có trong `.gitignore`).

1. Commit thay đổi code trước: Archify kiểm tra nguồn trên commit đã ghi, không đọc thay đổi chưa commit.
2. Sửa file `.json` cần vẽ lại:
   - đổi `meta.repository.revision` thành kết quả của `git rev-parse HEAD`;
   - sửa ô, mũi tên, nhãn theo code mới, và sửa `sources` (đường dẫn, `line`, `end_line`) cho khớp dòng code mới.
3. Chạy từ thư mục `docs/architecture` (cần Node 24 và Archify ở `~/.claude/skills/archify`):

   ```bash
   cd docs/architecture
   node ~/.claude/skills/archify/bin/archify.mjs finalize <loại> <tên>.json <tên>.html \
     --repo-root ../.. --quality <mức> --out-dir /tmp/archify-<tên> --json
   ```

   | File | `<loại>` | `<mức>` |
   | --- | --- | --- |
   | `system.architecture.json` | `architecture` | `showcase` |
   | `order-payment.sequence.json` | `sequence` | `showcase` |
   | `order.lifecycle.json` | `lifecycle` | `showcase` |
   | `cron.workflow.json` | `workflow` | `showcase` |
   | `database.erd.json` | `erd` | `standard` |

   Ví dụ: `node ~/.claude/skills/archify/bin/archify.mjs finalize lifecycle order.lifecycle.json order.lifecycle.html --repo-root ../.. --quality showcase --out-dir /tmp/archify-lifecycle --json`

4. Lệnh chỉ thành công khi in `"status":"pass"`. Nếu báo lỗi, đọc `diagnostics` (VD dòng nguồn không còn đúng, nhãn đè lên đường nối) rồi sửa JSON và chạy lại. `--out-dir` để biên nhận kiểm tra trình duyệt nằm ngoài repo.
