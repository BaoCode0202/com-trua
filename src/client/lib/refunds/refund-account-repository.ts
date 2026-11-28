import type { RefundAccount } from '@shared/refund-account';
import { requireAffectedRows } from '@client/lib/admin/affected-rows';
import { supabase } from '@client/lib/supabase';

// Tài khoản nhận hoàn nằm trong hồ sơ (PLAN mục 15.5): người dùng tự sửa qua supabase-js, RLS chỉ
// cho sửa hồ sơ của mình và chỉ 3 cột này (migration 001); database kiểm tra định dạng (011).

/** null khi chưa lưu. */
export async function fetchRefundAccount(userId: string): Promise<RefundAccount | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('refund_bank_code, refund_account_no, refund_account_name')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data?.refund_bank_code || !data.refund_account_no || !data.refund_account_name) return null;
  return {
    bankBin: data.refund_bank_code,
    accountNo: data.refund_account_no,
    accountName: data.refund_account_name,
  };
}

export async function saveRefundAccount(userId: string, account: RefundAccount): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      refund_bank_code: account.bankBin,
      refund_account_no: account.accountNo,
      refund_account_name: account.accountName,
    })
    .eq('id', userId)
    .select('id');
  if (error) throw error;
  requireAffectedRows(data);
}
