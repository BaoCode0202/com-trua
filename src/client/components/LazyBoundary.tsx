import { Component, type ErrorInfo, type ReactNode } from 'react';

interface LazyBoundaryProps {
  /** Tên phần tải riêng, chỉ để ghi cảnh báo (VD "Toaster"). */
  name: string;
  children: ReactNode;
}

interface LazyBoundaryState {
  hasFailed: boolean;
}

/**
 * Bọc một phần tải riêng KHÔNG thiết yếu (toast, hộp đăng nhập): tải lỗi (mất mạng, bản deploy cũ)
 * thì chỉ thiếu phần đó và ghi cảnh báo, không để cả trang thành màn lỗi. Phần thiết yếu (trang)
 * vẫn đi qua màn lỗi chung để có nút "Tải lại".
 */
export class LazyBoundary extends Component<LazyBoundaryProps, LazyBoundaryState> {
  state: LazyBoundaryState = { hasFailed: false };

  static getDerivedStateFromError(): LazyBoundaryState {
    return { hasFailed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.warn(
      `Không tải được ${this.props.name}:`,
      error instanceof Error ? error.message : error,
      info.componentStack,
    );
  }

  render(): ReactNode {
    return this.state.hasFailed ? null : this.props.children;
  }
}
