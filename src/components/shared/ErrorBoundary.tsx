import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Đã xảy ra lỗi giao diện không mong muốn.',
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('HanziFlow ErrorBoundary caught:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#FAFAF8] p-6 text-stone-900 dark:bg-[#0F1115] dark:text-stone-100">
          <div className="max-w-md rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <div className="font-hanzi mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C83E37] text-2xl font-bold text-white">
              流
            </div>
            <h1 className="text-lg font-extrabold">HanziFlow Ultimate gặp sự cố khởi chạy</h1>
            <p className="mt-2 rounded-xl bg-rose-50 p-3 font-mono text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-[#C83E37] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#A82C25]"
            >
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
