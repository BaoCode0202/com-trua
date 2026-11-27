import { useEffect, useRef, type MouseEvent, type PointerEvent, type RefObject } from 'react';

/**
 * Đồng bộ thẻ <dialog> gốc với trạng thái mở/đóng do bên ngoài quyết định, và xử lý bấm ra nền mờ.
 * showModal() của trình duyệt lo phần giữ focus trong hộp, phím Esc và trả focus khi đóng.
 */
export function useModalDialog(isOpen: boolean, initialFocusRef: RefObject<HTMLElement | null>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressStartedOnBackdropRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
      initialFocusRef.current?.focus();
    }
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen, initialFocusRef]);

  // Bấm vào nền mờ thì đích là chính thẻ dialog; bấm trong khung thì đích là phần tử con.
  // Chỉ đóng khi cả lúc nhấn lẫn lúc thả đều ở nền, để kéo chọn chữ rồi thả ra ngoài không đóng hộp.
  const backdropHandlers = {
    onPointerDown: (event: PointerEvent<HTMLDialogElement>) => {
      pressStartedOnBackdropRef.current = event.target === event.currentTarget;
    },
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      const isBackdropClick =
        pressStartedOnBackdropRef.current && event.target === event.currentTarget;
      pressStartedOnBackdropRef.current = false;
      if (isBackdropClick) event.currentTarget.close();
    },
  };

  const close = () => dialogRef.current?.close();

  return { dialogRef, backdropHandlers, close };
}
