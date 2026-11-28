import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { Navigate } from 'react-router';
import { Dialog, DialogOverlay, DialogPortal } from '@client/components/ui/dialog';
import { LOGIN_TITLE_ID, LoginDialogBody } from './LoginDialogBody';
import { LOGIN_POPUP_CLASS } from './login-surface';
import { useLoginCartSummary } from './useLoginCartSummary';
import { useLoginDialog } from './useLoginDialog';

/**
 * Hộp đăng nhập (PLAN mục 15.1, mockup DangNhap và DangNhapMobile).
 * Mở khi URL có `?login=1` và người dùng chưa đăng nhập. Đóng bằng nút ×, phím Esc hoặc bấm ra
 * nền mờ; focus vào nút Google khi mở và trả về nơi đã mở khi đóng.
 */
export function LoginDialog() {
  const dialog = useLoginDialog();
  const cartSummary = useLoginCartSummary();

  if (dialog.redirectTo !== null) return <Navigate to={dialog.redirectTo} replace />;

  return (
    <Dialog
      open={dialog.isOpen}
      // Esc và bấm ra nền mờ đi qua đây; nút × gọi thẳng dialog.close.
      onOpenChange={(nextOpen) => {
        if (!nextOpen) dialog.close();
      }}
      // Hộp bị đóng vì URL đổi (nút Back của trình duyệt) cũng phải quên lỗi cũ.
      onOpenChangeComplete={(nextOpen) => {
        if (!nextOpen) dialog.clearError();
      }}
    >
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Popup
          initialFocus={dialog.continueButtonRef}
          aria-labelledby={LOGIN_TITLE_ID}
          aria-describedby={dialog.describedBy}
          className={LOGIN_POPUP_CLASS}
        >
          <LoginDialogBody
            errorKind={dialog.errorKind}
            isRedirecting={dialog.isRedirecting}
            cartSummary={cartSummary}
            continueButtonRef={dialog.continueButtonRef}
            onContinue={dialog.continueWithGoogle}
            onClose={dialog.close}
          />
        </DialogPrimitive.Popup>
      </DialogPortal>
    </Dialog>
  );
}
