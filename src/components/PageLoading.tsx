import { cn } from '@/lib/utils';

interface PageLoadingProps {
  /** 화면 전체를 채울지(레이아웃 로딩) 본문 영역만 채울지(페이지 로딩) */
  fullScreen?: boolean;
}

/** 나눠 불러오는 페이지(React.lazy)의 코드를 받는 동안 보여주는 화면 */
function PageLoading({ fullScreen = false }: PageLoadingProps) {
  return (
    <div
      role="status"
      aria-label="페이지를 불러오는 중"
      className={cn(
        'flex items-center justify-center bg-main-background',
        fullScreen ? 'min-h-[100dvh]' : 'flex-1 py-24'
      )}
    >
      <div className="w-8 h-8 rounded-full border-2 border-gray-900 border-t-transparent animate-spin" />
    </div>
  );
}

export default PageLoading;
