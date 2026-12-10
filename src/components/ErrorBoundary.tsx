import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Đã xảy ra lỗi ngoài ý muốn.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("App ErrorBoundary caught:", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-[#F7F7F4] p-6 text-[#141714]">
          <div className="max-w-md w-full bg-white border border-[#E3E6E1] rounded-2xl p-6 flex flex-col gap-3">
            <h1 className="font-display text-lg font-bold text-[#0D4F09]">
              Không gian làm việc gặp sự cố tạm thời
            </h1>
            <p className="text-xs text-[#4F574F] leading-relaxed">
              Dữ liệu cục bộ của bạn vẫn an toàn. Hãy tải lại trang để tiếp tục thiết kế.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-1 px-4 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-xl cursor-pointer"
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
