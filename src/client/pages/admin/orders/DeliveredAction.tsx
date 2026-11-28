import { useId, useRef, useState, type RefObject } from 'react';
import { ConfirmDialog } from '@client/components/admin/ConfirmDialog';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { useMarkDelivered } from '@client/hooks/admin/useAdminOrders';
import { showErrorToast } from '@client/lib/admin/notify';
import { deliveryState, type BoardMenu } from '@client/lib/admin/orders-board';
import { showToast } from '@client/lib/toast';
import { formatVnClock } from '@shared/time';
import { deliveryHint } from './orders-view';

interface DeliveredActionProps {
  menu: BoardMenu;
  now: Date;
  /** Báo xong thì nút biến mất: focus về tiêu đề trang. */
  headingRef: RefObject<HTMLHeadingElement | null>;
}

/**
 * Nút "Cơm đã tới · báo Discord" (PLAN mục 15.7): trước giờ chốt bị khoá kèm lời giải thích; sau
 * giờ chốt hỏi lại rồi báo; báo rồi thì chỉ còn dòng "Cơm đã tới lúc HH:MM".
 */
export function DeliveredAction({ menu, now, headingRef }: DeliveredActionProps) {
  const markDelivered = useMarkDelivered();
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const hintId = useId();
  const state = deliveryState(menu, now);

  async function confirm(): Promise<void> {
    try {
      await markDelivered.mutateAsync(menu.id);
      setIsOpen(false);
      showToast({
        kind: 'success',
        icon: 'bowl',
        title: 'Đã báo cơm tới',
        description: 'Cả nhà sẽ thấy tin trên Discord để ra lấy cơm.',
      });
    } catch (error) {
      showErrorToast('Chưa báo được cơm tới', error);
    }
  }

  // Mâm ngày khác (chưa báo): database chỉ cho báo mâm hôm nay (MENU_NOT_TODAY) nên không hiện nút.
  if (state === 'not_today') return null;

  const isLocked = state === 'not_closed';
  // Hộp luôn được vẽ: báo xong thì nút đổi thành dòng "Cơm đã tới lúc", hộp vẫn phải đóng êm.
  const action =
    state === 'delivered' && menu.deliveredAt ? (
      <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-nui-bg px-3.5 py-1.5 font-extrabold text-nui-dark">
        <Icon name="checkCircle" strokeWidth={2.6} className="size-[18px] text-nui" />
        Cơm đã tới lúc {formatVnClock(menu.deliveredAt)}
      </span>
    ) : (
      <>
        <Button
          ref={buttonRef}
          disabled={isLocked}
          aria-describedby={isLocked ? hintId : undefined}
          className="h-[46px] rounded-lg border-2 bg-nui px-5 text-base shadow-md"
          onClick={() => setIsOpen(true)}
        >
          Cơm đã tới · báo Discord
        </Button>
        {isLocked && (
          <p id={hintId} className="m-0 text-[13px] text-ink-muted">
            {deliveryHint(menu)}
          </p>
        )}
      </>
    );

  return (
    <div className="flex flex-col items-start gap-1 sm:items-center">
      {action}
      <ConfirmDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        icon="bowl"
        tone="nui"
        title="Cơm đã về tới văn phòng?"
        description="Bot sẽ báo lên Discord cho cả nhà ra lấy cơm. Mỗi mâm chỉ báo được một lần."
        cancelLabel="Chưa tới"
        confirmLabel="Báo luôn"
        busyLabel="Đang báo…"
        isPending={markDelivered.isPending}
        onConfirm={() => void confirm()}
        returnFocusRef={buttonRef}
        fallbackFocusRef={headingRef}
      />
    </div>
  );
}
