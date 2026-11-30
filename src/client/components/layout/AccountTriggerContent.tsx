import { Icon } from '@client/components/ui/icon';
import { getInitials } from '@client/lib/person-name';

interface AccountTriggerContentProps {
  name: string;
}

/**
 * Ruột ô tài khoản (NinhBinh): chữ viết tắt, từ `sm` thêm tên và mũi tên xuống. Tên của nút lấy
 * từ chính chữ bên trong ("Tài khoản của <tên>"), để chữ đang hiện luôn nằm trong tên nút
 * (WCAG 2.5.3); mobile tên chỉ dành cho trình đọc màn hình.
 */
export function AccountTriggerContent({ name }: AccountTriggerContentProps) {
  return (
    <>
      <span className="sr-only">Tài khoản của </span>
      <span
        aria-hidden="true"
        className="flex items-center justify-center text-[13px] font-extrabold text-paper-raised sm:size-9 sm:rounded-full sm:bg-nui"
      >
        {getInitials(name)}
      </span>
      <span className="sr-only max-w-[180px] truncate text-[15px] font-bold text-ink sm:not-sr-only">
        {name}
      </span>
      <Icon
        name="chevronRight"
        strokeWidth={2.6}
        className="hidden size-4 rotate-90 text-ink sm:block"
      />
    </>
  );
}
