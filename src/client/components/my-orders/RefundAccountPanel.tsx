import type { UseQueryResult } from '@tanstack/react-query';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { SongNuoc } from '@client/components/brand/SongNuoc';
import { Button } from '@client/components/ui/button';
import { CardBand } from '@client/components/ui/card';
import { Icon } from '@client/components/ui/icon';
import { Skeleton } from '@client/components/ui/skeleton';
import { describeError } from '@client/lib/describe-error';
import { formatVnd } from '@shared/money';
import type { RefundAccount } from '@shared/refund-account';
import { REFUND_ACCOUNT_ANCHOR, REFUND_PANEL_TITLE_ID } from './my-orders-focus';
import { refundAccountView } from './my-orders-view';
import { RefundAccountForm } from './RefundAccountForm';

interface RefundAccountPanelProps {
  query: UseQueryResult<RefundAccount | null>;
  /** Tiền đang chờ hoàn mà chưa có tài khoản nhận (0 = không có). */
  pendingRefundAmount?: number;
  /**
   * Phần phía trên thẻ đã tải xong (danh sách đơn). Mở bằng `#tai-khoan-nhan-hoan` thì chờ tới lúc
   * này mới cuộn tới thẻ, để trang không xô lệch sau khi đã cuộn.
   */
  isLayoutReady?: boolean;
}

/**
 * Mở `/my-orders#tai-khoan-nhan-hoan` (menu tài khoản): cuộn tới thẻ và đặt focus vào tiêu đề,
 * cả khi đang ở sẵn trang này mà bấm lại.
 */
function useScrollToAnchor(
  sectionRef: RefObject<HTMLElement | null>,
  titleRef: RefObject<HTMLHeadingElement | null>,
  isReady: boolean,
): void {
  const location = useLocation();
  const isTargeted = location.hash === `#${REFUND_ACCOUNT_ANCHOR}`;
  useEffect(() => {
    if (!isTargeted || !isReady) return;
    sectionRef.current?.scrollIntoView({ block: 'start' });
    titleRef.current?.focus({ preventScroll: true });
  }, [isTargeted, isReady, location.key, sectionRef, titleRef]);
}

const BODY_CLASS = 'flex flex-col gap-3 px-5 pt-2 pb-5';

interface SavedAccountProps {
  account: RefundAccount;
  onEdit: () => void;
}

function SavedAccount({ account, onEdit }: SavedAccountProps) {
  const view = refundAccountView(account);
  const lastDigits = account.accountNo.slice(-4);
  return (
    <div className={BODY_CLASS}>
      <p className="m-0 flex flex-col leading-[1.35]">
        <span className="text-[13px] text-ink-muted">{view.bankName}</span>
        <span
          aria-hidden="true"
          className="font-display text-[22px] font-extrabold tracking-[0.04em] tabular-nums"
        >
          {view.maskedNo}
        </span>
        <span className="sr-only">Số tài khoản có đuôi {lastDigits}</span>
        <span className="font-semibold break-words">{view.accountName}</span>
      </p>
      <Button
        variant="outline"
        size="sm"
        className="self-start rounded-lg border-2 bg-paper font-body text-[14.5px] font-bold shadow-none"
        onClick={onEdit}
      >
        Sửa tài khoản
      </Button>
      <span className="font-hand text-lg leading-tight text-ink-soft">
        Lỡ hủy đơn đã trả thì tiền về đây nhé.
      </span>
    </div>
  );
}

function PanelLoading() {
  return (
    <div role="status" aria-busy="true" className={BODY_CLASS}>
      <span className="sr-only">Đang tải tài khoản nhận hoàn…</span>
      <Skeleton tone="raised" className="h-3.5 w-24" />
      <Skeleton tone="raised" className="h-6 w-32" />
      <Skeleton tone="raised" className="h-4 w-44" />
    </div>
  );
}

function PanelError({ query }: RefundAccountPanelProps) {
  return (
    <div className={BODY_CLASS}>
      <p role="alert" className="m-0 text-sm text-danger-ink">
        {describeError(query.error)}
      </p>
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        isBusy={query.isFetching}
        busyLabel="Đang tải…"
        onClick={() => void query.refetch()}
      >
        Thử lại
      </Button>
    </div>
  );
}

/**
 * Thẻ "Tài khoản nhận hoàn" ở cột phải (mockup DonCuaToi): đã lưu thì hiện ngân hàng, số tài khoản
 * che bớt, tên và nút "Sửa tài khoản"; chưa lưu hoặc đang sửa thì hiện form.
 */
export function RefundAccountPanel({
  query,
  pendingRefundAmount = 0,
  isLayoutReady = true,
}: RefundAccountPanelProps) {
  const [isEditing, setIsEditing] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  useScrollToAnchor(sectionRef, titleRef, isLayoutReady && !query.isPending);
  const account = query.data ?? null;

  function closeEditor(): void {
    setIsEditing(false);
    // Form vừa biến mất: đưa focus về tiêu đề thẻ thay vì để rơi về <body>.
    titleRef.current?.focus();
  }

  let body;
  if (query.isPending) body = <PanelLoading />;
  else if (query.isError) body = <PanelError query={query} />;
  else if (account && !isEditing)
    body = <SavedAccount account={account} onEdit={() => setIsEditing(true)} />;
  else {
    body = (
      <div className={BODY_CLASS}>
        {!account &&
          (pendingRefundAmount > 0 ? (
            <p className="m-0 text-sm font-semibold text-son">
              Bạn đang có {formatVnd(pendingRefundAmount)} chờ hoàn mà chưa có tài khoản nhận. Lưu
              tài khoản để nhận lại tiền nhé.
            </p>
          ) : (
            <p className="m-0 text-sm text-ink-soft">
              Lưu sẵn để lỡ hủy đơn đã trả thì nhận lại tiền nhanh hơn.
            </p>
          ))}
        <RefundAccountForm
          account={account}
          idPrefix="refund-panel"
          autoFocus={isEditing}
          onSaved={closeEditor}
          onCancel={account ? closeEditor : undefined}
        />
      </div>
    );
  }

  return (
    <section
      ref={sectionRef}
      id={REFUND_ACCOUNT_ANCHOR}
      aria-labelledby={REFUND_PANEL_TITLE_ID}
      className="scroll-mt-4 overflow-hidden rounded-6xl border-[2.5px] border-ink bg-paper-raised text-ink shadow-2xl"
    >
      <CardBand className="justify-start gap-2.5 px-5">
        <Icon name="bank" strokeWidth={2.2} className="size-6" />
        <h2
          ref={titleRef}
          id={REFUND_PANEL_TITLE_ID}
          tabIndex={-1}
          className="m-0 text-[21px] outline-none"
        >
          Tài khoản nhận hoàn
        </h2>
      </CardBand>
      <SongNuoc flipped base="raised" />
      {body}
    </section>
  );
}
