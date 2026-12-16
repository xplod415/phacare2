import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อข้อมูล',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7FAF8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#DCE8E0] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#0F291E]">
              ไม่สามารถดำเนินการต่อได้ชั่วคราว
            </h2>
            <p className="text-sm text-[#4A6357] leading-relaxed">
              ระบบตรวจพบปัญหาในการเข้าถึงข้อมูล ({this.state.message})
              กรุณาลองโหลดหน้าใหม่อีกครั้ง
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 bg-[#1B6B4A] text-white text-sm font-medium rounded-xl hover:bg-[#15563B] transition-colors"
            >
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
