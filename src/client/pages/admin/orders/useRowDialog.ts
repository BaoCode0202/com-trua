import { useRef, useState, type RefObject } from 'react';

type RowId = string | number;

interface RowDialogState<T> {
  id: RowId;
  /** Bản lúc mở hộp: dùng khi dòng đã rời danh sách (vừa xử lý xong, hộp đang đóng). */
  snapshot: T;
  isOpen: boolean;
}

interface RowDialogOptions<T> {
  /** Việc xong làm dòng (và nút) biến mất: focus về khung tab. */
  fallbackRef: RefObject<HTMLElement | null>;
  /** Danh sách đang hiện: hộp luôn đọc bản mới nhất của dòng (dữ liệu tự tải lại mỗi 20 giây). */
  items: readonly T[];
  idOf: (item: T) => RowId;
}

export interface RowDialog<T> {
  /** Dòng đang mở hộp (bản mới nhất); vẫn giữ trong lúc hộp đóng để nội dung không biến mất. */
  item: T | null;
  isOpen: boolean;
  openFor: (item: T, trigger: HTMLElement) => void;
  setOpen: (open: boolean) => void;
  /** Hộp đã đóng hẳn: bỏ dòng đang giữ. */
  onClosed: () => void;
  /** Nút đã mở hộp: hủy thì focus về đây. */
  triggerRef: RefObject<HTMLElement | null>;
  fallbackRef: RefObject<HTMLElement | null>;
  focusAfterClose: () => HTMLElement | null;
}

/** Một hộp thoại dùng chung cho mọi dòng của một tab (hủy đơn, đã hoàn, gán, hoàn tay, bỏ qua). */
export function useRowDialog<T>({ fallbackRef, items, idOf }: RowDialogOptions<T>): RowDialog<T> {
  const [state, setState] = useState<RowDialogState<T> | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const item = state
    ? (items.find((candidate) => idOf(candidate) === state.id) ?? state.snapshot)
    : null;

  return {
    item,
    isOpen: state?.isOpen ?? false,
    openFor: (target, trigger) => {
      triggerRef.current = trigger;
      setState({ id: idOf(target), snapshot: target, isOpen: true });
    },
    setOpen: (open) => setState((current) => current && { ...current, isOpen: open }),
    onClosed: () => setState((current) => (current?.isOpen ? current : null)),
    triggerRef,
    fallbackRef,
    focusAfterClose: () =>
      triggerRef.current?.isConnected ? triggerRef.current : fallbackRef.current,
  };
}
