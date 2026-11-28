import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type UseFormReturn } from 'react-hook-form';
import {
  refundAccountFormSchema,
  type RefundAccount,
  type RefundAccountFormInput,
} from '@shared/refund-account';

/** Form tài khoản nhận hoàn: nhập chuỗi thô, ra RefundAccount đã chuẩn hoá (bỏ khoảng trắng, in hoa). */
export type RefundAccountFormApi = UseFormReturn<RefundAccountFormInput, unknown, RefundAccount>;

const EMPTY_ACCOUNT: RefundAccountFormInput = { bankBin: '', accountNo: '', accountName: '' };

/** Form điền sẵn tài khoản đã lưu (nếu có). Mỗi lần mở form thì gọi lại (component mới). */
export function useRefundAccountForm(account: RefundAccount | null): RefundAccountFormApi {
  return useForm<RefundAccountFormInput, unknown, RefundAccount>({
    resolver: zodResolver(refundAccountFormSchema),
    defaultValues: account ?? EMPTY_ACCOUNT,
  });
}
