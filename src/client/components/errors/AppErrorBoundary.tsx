import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorScreen } from './ErrorScreen';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

/**
 * Lưới cuối cho lỗi ngoài router (provider trong App, màn chờ lúc mở app): hiện cùng màn lỗi với
 * router thay cho trang trắng. Lỗi trong các trang đã có RouteErrorScreen của router bắt trước.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Lỗi ngoài router:', error, info.componentStack);
  }

  render(): ReactNode {
    return this.state.hasError ? <ErrorScreen /> : this.props.children;
  }
}
