import type { RefObject } from 'react';
import { Link } from 'react-router';
import { MamIcon } from '@client/components/brand/MamIcon';
import { SongNuoc } from '@client/components/brand/SongNuoc';
import { TrangAnBanner } from '@client/components/brand/TrangAnBanner';
import { Icon } from '@client/components/ui/icon';
import { authErrorMessage, type AuthErrorKind } from '@client/lib/auth-error';
import { PRIVACY_PATH } from '@client/lib/privacy';
import { GoogleSignInButton } from './GoogleSignInButton';

export const LOGIN_TITLE_ID = 'login-title';
export const LOGIN_DESCRIPTION_ID = 'login-description';
export const LOGIN_ERROR_ID = 'login-error';

/** Giỏ hàng đang chờ đặt, hiện ở chip vàng. Số tiền do nơi gọi định dạng sẵn. */
export interface LoginCartSummary {
  portionCount: number;
  totalLabel: string;
}

interface LoginDialogBodyProps {
  errorKind: AuthErrorKind | null;
  isRedirecting: boolean;
  /** Không có giỏ (VD mở từ nút "Đăng nhập" trên header) thì ẩn chip vàng. */
  cartSummary?: LoginCartSummary | null;
  continueButtonRef?: RefObject<HTMLButtonElement | null>;
  onContinue: () => void;
  onClose: () => void;
  /** Đổi hậu tố id khi vẽ nhiều bản cùng lúc (trang kitchen-sink) để id không trùng nhau. */
  idSuffix?: string;
}

interface CartNoteProps {
  cartSummary: LoginCartSummary;
}

function CartNote({ cartSummary }: CartNoteProps) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border-2 border-ink bg-lua-bg px-3 py-2 text-ink @md:gap-3 @md:rounded-xl @md:px-3.5 @md:py-2.5">
      <MamIcon className="size-[26px] @md:size-[30px]" />
      <span className="flex flex-col leading-[1.3]">
        <span className="text-[14.5px] font-extrabold @md:text-base">
          Mâm của bạn: {cartSummary.portionCount} suất · {cartSummary.totalLabel}
        </span>
        <span className="font-hand text-base text-lua-ink @md:text-[17px]">
          vẫn giữ nguyên sau khi đăng nhập
        </span>
      </span>
    </div>
  );
}

interface ErrorNoteProps {
  id: string;
  errorKind: AuthErrorKind;
}

function ErrorNote({ id, errorKind }: ErrorNoteProps) {
  return (
    <div
      id={id}
      role="alert"
      className="flex items-start gap-2.5 rounded-lg border-2 border-ink bg-danger-bg px-3 py-2.5 text-[13.5px] text-danger-ink @md:rounded-xl @md:px-3.5 @md:py-3 @md:text-[14.5px]"
    >
      {/* Sheet mobile trong mockup không có icon, chỉ có lời báo. */}
      <Icon name="alert" className="mt-0.5 hidden text-son @md:block" />
      <span>{authErrorMessage(errorKind)}</span>
    </div>
  );
}

interface IllustrationHeaderProps {
  onClose: () => void;
}

function IllustrationHeader({ onClose }: IllustrationHeaderProps) {
  return (
    <>
      <div className="relative border-b-[2.5px] border-ink @md:border-b-0">
        <span
          aria-hidden="true"
          className="absolute top-2 left-1/2 -ml-6 h-[5px] w-12 rounded-full bg-ink opacity-35 @md:hidden"
        />
        <TrangAnBanner />
        <button
          type="button"
          aria-label="Đóng"
          onClick={onClose}
          className="absolute top-3 right-3 flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-ink bg-paper-raised text-ink transition-transform duration-100 hover:bg-paper-deep active:scale-90 @md:shadow-sm"
        >
          <Icon name="close" strokeWidth={2.6} className="size-[18px] @md:size-5" />
        </button>
      </div>
      <SongNuoc size="sm" base="raised" className="@md:hidden" />
      <SongNuoc base="raised" className="hidden border-t-[2.5px] border-ink @md:block" />
    </>
  );
}

/**
 * Nội dung hộp đăng nhập (DangNhap, DangNhapMobile): tranh Tràng An, lời mời, chip giỏ hàng,
 * khung báo sai tài khoản, nút Google. Cỡ chữ và khoảng cách theo bề rộng của hộp chứa
 * (container query), nên khối cha phải có class `@container`.
 */
export function LoginDialogBody({
  errorKind,
  isRedirecting,
  cartSummary = null,
  continueButtonRef,
  onContinue,
  onClose,
  idSuffix = '',
}: LoginDialogBodyProps) {
  return (
    <>
      <IllustrationHeader onClose={onClose} />
      <div className="flex flex-col gap-3 px-[18px] pt-3 pb-[max(24px,env(safe-area-inset-bottom))] @md:gap-3.5 @md:px-[30px] @md:pt-[18px] @md:pb-[26px]">
        <div>
          <span className="inline-block -rotate-3 font-hand text-[22px] leading-none text-son @md:text-[26px]">
            Khoan đã nào,
          </span>
          <h2
            id={`${LOGIN_TITLE_ID}${idSuffix}`}
            className="mt-0.5 mb-0 font-display text-[26px] leading-[1.1] font-extrabold @md:text-[32px]"
          >
            Đăng nhập để đặt cơm nhé
          </h2>
        </div>
        <p
          id={`${LOGIN_DESCRIPTION_ID}${idSuffix}`}
          className="m-0 text-[14.5px] text-ink-soft @md:text-[15.5px]"
        >
          Dùng tài khoản Google công ty để mình biết mâm này của ai
          <span className="hidden @md:inline">, có gì còn báo cho bạn</span>.
        </p>

        {cartSummary && <CartNote cartSummary={cartSummary} />}
        {errorKind && <ErrorNote id={`${LOGIN_ERROR_ID}${idSuffix}`} errorKind={errorKind} />}

        <GoogleSignInButton
          ref={continueButtonRef}
          isRedirecting={isRedirecting}
          isRetry={errorKind !== null}
          onClick={onContinue}
        />
        <p className="m-0 flex items-center justify-center gap-2 text-center text-[12.5px] text-ink-muted @md:text-[13px]">
          <Icon name="lock" strokeWidth={2.2} className="hidden size-[15px] @md:block" />
          <span>
            Chỉ nhận tài khoản @ticketbox.vn · chỉ lấy tên và email ·{' '}
            <Link to={PRIVACY_PATH} className="font-semibold text-ink underline underline-offset-2">
              Quyền riêng tư
            </Link>
          </span>
        </p>
      </div>
    </>
  );
}
