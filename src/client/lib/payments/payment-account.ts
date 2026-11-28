import { findBankByBin } from '@shared/banks';
import { supabase } from '@client/lib/supabase';

// Tài khoản nhận tiền của quán (trang Cài đặt) để dựng QR và dòng chữ "chuyển khoản tới đâu".
// Người đã đăng nhập đọc được mọi cột Cài đặt (migration 001); số tài khoản chỉ nằm một nơi.

export interface PaymentAccount {
  bankBin: string;
  /** Tên ngắn của ngân hàng để hiện, VD "MBBank"; mã lạ thì null. */
  bankName: string | null;
  accountNo: string;
  accountName: string;
}

export interface PaymentSettings {
  /** null khi quán chưa điền đủ ngân hàng và số tài khoản trong Cài đặt. */
  account: PaymentAccount | null;
  /** Giờ cơm tới, "HH:MM" giờ VN; null nếu chưa đặt. */
  deliveryTime: string | null;
}

const CLOCK_PREFIX = /^(\d{2}:\d{2})/;

export async function fetchPaymentSettings(): Promise<PaymentSettings> {
  const { data, error } = await supabase
    .from('settings')
    .select('bank_code, bank_account_no, bank_account_name, delivery_time')
    .single();
  if (error) throw error;

  const bankBin = data.bank_code.trim();
  const accountNo = data.bank_account_no.trim();
  const account =
    bankBin && accountNo
      ? {
          bankBin,
          bankName: findBankByBin(bankBin)?.shortName ?? null,
          accountNo,
          accountName: data.bank_account_name.trim(),
        }
      : null;
  const deliveryTime = data.delivery_time
    ? (CLOCK_PREFIX.exec(data.delivery_time)?.[1] ?? null)
    : null;
  return { account, deliveryTime };
}
