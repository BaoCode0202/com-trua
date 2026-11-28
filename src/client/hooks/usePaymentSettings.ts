import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { fetchPaymentSettings, type PaymentSettings } from '@client/lib/payments/payment-account';

export const paymentSettingsKeys = {
  all: ['payment-settings'] as const,
};

/**
 * Tài khoản nhận tiền và giờ cơm tới (trang thanh toán, trang thành công). Không giữ cache cũ:
 * admin đổi tài khoản thì QR mới phải trỏ ngay tới tài khoản mới (webhook chỉ nhận tài khoản đang
 * lưu trong Cài đặt).
 */
export function usePaymentSettings(): UseQueryResult<PaymentSettings> {
  return useQuery({
    queryKey: paymentSettingsKeys.all,
    queryFn: fetchPaymentSettings,
    staleTime: 0,
  });
}
