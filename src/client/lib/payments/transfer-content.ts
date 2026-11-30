// Nội dung chuyển khoản của một đơn (QR và dòng "chuyển khoản tay").
//
// VietinBank (tài khoản cá nhân, hộ kinh doanh) chỉ đẩy giao dịch về SePay khi nội dung BẮT ĐẦU
// bằng từ khoá SEVQR (docs.sepay.vn/ket-noi-vietinbank.html, developer.sepay.vn › Tạo QR code).
// Thiếu từ khoá thì tiền vẫn vào tài khoản nhưng app không bao giờ biết. Mã đơn đứng sau vẫn được
// SePay và database nhận ra (tìm "CM" + 6 ký tự ở mọi vị trí, migration 009).

const VIETINBANK_BIN = '970415';
const VIETINBANK_SEPAY_KEYWORD = 'SEVQR';

export function transferContent(orderCode: string, bankBin: string): string {
  return bankBin === VIETINBANK_BIN ? `${VIETINBANK_SEPAY_KEYWORD} ${orderCode}` : orderCode;
}
