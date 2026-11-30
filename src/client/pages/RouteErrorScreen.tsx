import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { ErrorScreen } from '@client/components/errors/ErrorScreen';

/**
 * Màn lỗi chung của router: lỗi khi vẽ trang, hoặc không tải được một phần mã của trang (thường
 * gặp với tab cũ sau một lần deploy). Bắt cả lỗi trong trang tải riêng và trong khung admin.
 */
export function RouteErrorScreen() {
  const error = useRouteError();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorScreen />;
}
