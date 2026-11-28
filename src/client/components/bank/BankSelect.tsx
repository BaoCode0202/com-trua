import type { ComponentProps } from 'react';
import { Select } from '@client/components/ui/input';
import { BANKS } from '@shared/banks';

interface BankSelectProps extends Omit<ComponentProps<'select'>, 'children'> {
  /** Hiện thêm mã BIN cạnh tên ("MB · 970422"): trang Cài đặt cần, người đặt cơm thì không. */
  showBin?: boolean;
}

/**
 * Ô chọn ngân hàng VietQR, giá trị là mã BIN. Dùng chung cho tài khoản nhận tiền của quán (Cài đặt)
 * và tài khoản nhận hoàn của người đặt (Đơn của tôi). Nhận `ref` của react-hook-form qua props.
 */
export function BankSelect({ showBin = false, ...props }: BankSelectProps) {
  return (
    <Select {...props}>
      <option value="">Chọn ngân hàng</option>
      {BANKS.map((bank) => (
        <option key={bank.bin} value={bank.bin}>
          {showBin ? `${bank.shortName} · ${bank.bin}` : bank.shortName}
        </option>
      ))}
    </Select>
  );
}
