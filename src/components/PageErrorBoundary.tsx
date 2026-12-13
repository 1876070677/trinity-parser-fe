import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCw } from 'lucide-react';

import { cn } from '@/lib/utils';

interface PageErrorBoundaryProps {
  children: ReactNode;
  /** 화면 전체를 채울지(레이아웃) 본문 영역만 채울지(페이지) */
  fullScreen?: boolean;
}

interface PageErrorBoundaryState {
  hasError: boolean;
}

/**
 * 나눠 불러오는 페이지(React.lazy)의 코드를 받지 못했을 때(오프라인, 배포 직후 새로고침해도 파일이 없음 등)
 * 앱 전체가 사라지지 않도록 안내 화면을 보여준다. 다른 렌더링 에러도 함께 잡는다.
 * 페이지 이동 시 초기화하려면 key 를 경로로 준다.
 */
class PageErrorBoundary extends Component<PageErrorBoundaryProps, PageErrorBoundaryState> {
  state: PageErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): PageErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        role="alert"
        className={cn(
          'flex items-center justify-center bg-main-background px-6',
          this.props.fullScreen ? 'min-h-[100dvh]' : 'flex-1 py-24'
        )}
      >
        <div className="text-center space-y-3">
          <p className="text-sm font-semibold text-gray-900">페이지를 불러오지 못했어요</p>
          <p className="text-xs text-gray-500">네트워크 연결을 확인한 뒤 새로고침해 주세요.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-gray-900 hover:bg-black text-white shadow-xs active:scale-95 transition-all duration-200 cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
            새로고침
          </button>
        </div>
      </div>
    );
  }
}

export default PageErrorBoundary;
