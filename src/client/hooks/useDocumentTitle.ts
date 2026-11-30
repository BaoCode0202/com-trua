import { useEffect } from 'react';

/** Đặt tiêu đề tab trình duyệt khi trang đang hiện; rời trang thì trả lại tiêu đề cũ. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
