# Mockup tham chiếu — "Mâm cơm Ninh Bình"

Các file `.dc.html` là mockup đã được Baro duyệt. Đây là **tham chiếu thị giác**, không phải code để chạy trong app: hãy dựng lại bằng React + Tailwind + component, giữ đúng màu, chữ, khoảng cách, viền, bóng, SVG và câu chữ.

| File | Màn | Kích thước |
|---|---|---|
| `NinhBinh.dc.html` | Mâm hôm nay — desktop | 1280 (trang co giãn) |
| `NinhBinhMobile.dc.html` | Mâm hôm nay — mobile | 390 × 844 |
| `ThanhToan.dc.html` | Thanh toán — desktop | 1280 |
| `ThanhToanMobile.dc.html` | Thanh toán — mobile | 390 × 844 |
| `ThanhCong.dc.html` | Thanh toán thành công — desktop | 1280 |
| `ThanhCongMobile.dc.html` | Thanh toán thành công — mobile | 390 × 844 |
| `ThongBao.dc.html` | Toast & hộp thoại | 1280 × 2000 |
| `DangNhap.dc.html` | Modal đăng nhập (khi bấm đặt cơm lúc chưa đăng nhập) — desktop | 1280 × 860 |
| `DangNhapMobile.dc.html` | Sheet đăng nhập — mobile | 390 × 844 |
| `TaiTrang.dc.html` | Màn chờ toàn trang (vào app / sau khi đăng nhập) — desktop | 1280 × 800 |
| `TaiTrangMobile.dc.html` | Màn chờ toàn trang — mobile | 390 × 844 |
| `TrangThaiTai.dc.html` | Skeleton, tạo mã QR, nút đang xử lý, thanh chuyển trang | 1280 × 1620 |
| `DonCuaToi.dc.html` | Đơn của tôi (danh sách theo ngày, lọc, tài khoản nhận hoàn, tổng tháng) — desktop | 1280 (trang co giãn) |
| `DonCuaToiMobile.dc.html` | Đơn của tôi — mobile | 390 × 844 |
| `AdminMenu.dc.html` | Admin · Mâm hôm nay (menu theo ngày, thư viện món, Publish, Chốt sớm) — desktop | 1280 (trang co giãn) |
| `AdminDonHang.dc.html` | Admin · Đơn hàng (4 tab: Gửi quán, Phát cơm, Cần hoàn tiền, Giao dịch chưa khớp) — desktop | 1280 (trang co giãn) |
| `AdminCaiDat.dc.html` | Admin · Cài đặt (nhận đơn, giao cơm, tài khoản nhận tiền, phí dịch vụ) — desktop | 1280 (trang co giãn) |

## Cách đọc định dạng

- Toàn bộ style viết **inline** (`style="..."`) — đọc thẳng giá trị màu, cỡ chữ, padding, bo góc, `box-shadow`.
- `<svg><defs><pattern id="...">` ở đầu file: hoa văn giấy dó, chiếu cói (`coiRed/Green/Blue`), sóng nước. Đóng thành component trong `src/client/components/brand/`.
- `{{ten}}` là giá trị lấy từ hàm `renderVals()` trong thẻ `<script type="text/x-dc">` cuối file; `{{accent}}` = màu chính (mặc định `#B8322A`).
- `<sc-for list="{{dishes}}" as="d">` = vòng lặp; dữ liệu mẫu nằm trong `renderVals()`.
- `<sc-if value="{{dieuKien}}">` = hiển thị có điều kiện (VD trạng thái mở/đã chốt, hết suất, đang chờ/chuyển thiếu/hết hạn).
- `<helmet><style>` chứa `@keyframes` cho animation (khói bốc, thuyền nhấp nhô, shimmer, spinner); đều tắt khi `prefers-reduced-motion`.
- `data-props` trên thẻ script khai báo các biến thể để xem trên canvas (màu chính, `closed`, `status`). Trong app, đó là **trạng thái thật** lấy từ dữ liệu.
- Mã QR trong mockup là hình minh họa; app thật dùng ảnh VietQR Quick Link (PLAN mục 11.1).
- Tên món, giá, "Lan Nguyễn", ngày 30/11, giờ giao 11:45, mã `CMA7K2Q9` đều là **dữ liệu mẫu**. `[NGÂN HÀNG]`, `[SỐ TÀI KHOẢN]`, `[TÊN CHỦ TÀI KHOẢN]` là placeholder lấy từ `settings`.

Các màn Admin chỉ có bản desktop: trên mobile, thanh bên chuyển thành thanh điều hướng ở trên, bảng cuộn ngang trong khung. Chỗ mockup chưa vẽ (form thêm/sửa món, trạng thái trống, hộp thoại hủy đơn có ghi chú) dựng theo cùng hệ token và component, ưu tiên rõ ràng, gọn hơn trang người dùng.
