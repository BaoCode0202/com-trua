interface PageStatusProps {
  message: string;
}

// Trạng thái chờ toàn trang (đang kiểm tra phiên đăng nhập, đang đọc quyền...).
export function PageStatus({ message }: PageStatusProps) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <p role="status">{message}</p>
    </main>
  );
}
