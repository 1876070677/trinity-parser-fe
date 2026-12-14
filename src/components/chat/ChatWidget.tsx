import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { ChevronDown, LogIn, MessagesSquare, WifiOff, X } from 'lucide-react';

import ChatComposer from '@/components/chat/ChatComposer';
import ChatMessageList from '@/components/chat/ChatMessageList';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ChatConnectionStatus } from '@/common/types/chat';
import { cn } from '@/lib/utils';
import { useChatStore } from '@/zustand/chatStore';

const MOBILE_QUERY = '(max-width: 767px)';
/** 화면에 보이는 높이가 레이아웃 높이보다 이만큼 이상 작으면 키보드가 올라온 것으로 본다. */
const KEYBOARD_MIN_HEIGHT_PX = 120;

const subscribeMobileQuery = (onChange: () => void) => {
  const mql = window.matchMedia(MOBILE_QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
};

/** 모바일 전체 화면 모드인지 (화면 회전·창 크기 변경을 따라간다) */
const useIsMobile = () => useSyncExternalStore(subscribeMobileQuery, () => window.matchMedia(MOBILE_QUERY).matches);

/**
 * 모바일 키보드는 "화면에 보이는 영역"(visual viewport)만 줄이고, fixed·100dvh 의 기준인 레이아웃 영역은 그대로 둔다.
 * 그래서 키보드가 올라오면 브라우저가 화면을 밀어 올리고, 패널 아래로 뒤쪽 페이지가 드러난다.
 * 패널의 위치·높이를 보이는 영역에 직접 맞춘다. (매 프레임 바뀔 수 있어 리렌더링 없이 style 을 바로 고친다)
 */
function useFitToVisualViewport(ref: RefObject<HTMLElement>, enabled: boolean) {
  useLayoutEffect(() => {
    const el = ref.current;
    const vv = window.visualViewport;
    if (!enabled || !el || !vv) return;

    const update = () => {
      el.style.top = `${vv.offsetTop}px`;
      el.style.height = `${vv.height}px`;
      // 키보드가 올라와 있으면 홈 인디케이터용 아래 여백은 키보드 위 빈 줄이 될 뿐이라 없앤다.
      const isKeyboardOpen = document.documentElement.clientHeight - vv.height > KEYBOARD_MIN_HEIGHT_PX;
      el.style.paddingBottom = isKeyboardOpen ? '0px' : '';
    };

    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      el.style.top = '';
      el.style.height = '';
      el.style.paddingBottom = '';
    };
  }, [ref, enabled]);
}

/**
 * 모바일 전체 화면일 때 뒤쪽 페이지 스크롤 잠금.
 * iOS Safari 는 body 의 overflow: hidden 만으로는 스크롤이 막히지 않으므로 body 자체를 고정하고,
 * 닫을 때 원래 스크롤 위치로 되돌린다.
 */
function useLockBodyScroll(enabled: boolean) {
  useLayoutEffect(() => {
    if (!enabled) return;
    const { body } = document;
    const scrollY = window.scrollY;
    const prevStyle = body.getAttribute('style');
    Object.assign(body.style, {
      position: 'fixed',
      top: `-${scrollY}px`,
      left: '0',
      right: '0',
      overflow: 'hidden',
    });
    return () => {
      if (prevStyle === null) body.removeAttribute('style');
      else body.setAttribute('style', prevStyle);
      window.scrollTo(0, scrollY);
    };
  }, [enabled]);
}

interface ChatStatusLineProps {
  status: ChatConnectionStatus;
  onlineCount: number | null;
  myDisplayId: string | null;
}

function ChatStatusLine({ status, onlineCount, myDisplayId }: ChatStatusLineProps) {
  if (status !== 'connected') {
    return (
      <p className="flex items-center gap-1.5 text-[11px] text-gray-500 mt-0.5">
        <span
          className={cn('w-1.5 h-1.5 rounded-full', status === 'connecting' ? 'bg-amber-400 animate-pulse' : 'bg-gray-300')}
        />
        {status === 'connecting' ? '연결 중...' : '연결 끊김'}
      </p>
    );
  }

  return (
    <p className="flex items-center gap-1.5 text-[11px] text-gray-500 mt-0.5 min-w-0">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
      {/* presence 는 접속 약 1초 뒤에 처음 오므로 그 전엔 스켈레톤 */}
      {onlineCount === null ? (
        <span className="inline-block w-14 h-2.5 rounded-full bg-gray-200 animate-pulse" aria-label="접속자 수 불러오는 중" />
      ) : (
        <span className="shrink-0">
          <span className="font-semibold text-gray-700 tabular-nums">{onlineCount.toLocaleString()}</span>명 접속 중
        </span>
      )}
      {myDisplayId && <span className="truncate text-gray-400">· 나는 익명 {myDisplayId}</span>}
    </p>
  );
}

function ChatPanel() {
  const navigate = useNavigate();
  const panelRef = useRef<HTMLElement>(null);
  const isMobile = useIsMobile();
  useFitToVisualViewport(panelRef, isMobile);
  const {
    status,
    myDisplayId,
    onlineCount,
    messages,
    pending,
    hasNextPage,
    isLoadingHistory,
    isHistoryReady,
    errorMessage,
    close,
    loadOlder,
    sendMessage,
    retryMessage,
    removeMessage,
  } = useChatStore(
    useShallow((s) => ({
      status: s.status,
      myDisplayId: s.myDisplayId,
      onlineCount: s.onlineCount,
      messages: s.messages,
      pending: s.pending,
      hasNextPage: s.hasNextPage,
      isLoadingHistory: s.isLoadingHistory,
      isHistoryReady: s.isHistoryReady,
      errorMessage: s.errorMessage,
      close: s.close,
      loadOlder: s.loadOlder,
      sendMessage: s.sendMessage,
      retryMessage: s.retryMessage,
      removeMessage: s.removeMessage,
    }))
  );
  // 서버 확인 전/실패한 내 메시지는 항상 맨 아래에 붙인다.
  const visibleMessages = useMemo(() => [...messages, ...pending], [messages, pending]);

  return (
    <section
      ref={panelRef}
      role="dialog"
      aria-label="실시간 채팅"
      className={cn(
        'fixed z-50 flex flex-col bg-white overflow-hidden',
        // Mobile: 전체 화면 시트 (top·height 는 useFitToVisualViewport 가 키보드에 맞춰 고친다. 100dvh 는 그 전 기본값)
        'inset-x-0 top-0 h-[100dvh] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]',
        'animate-in fade-in-0 slide-in-from-bottom-8 duration-200',
        // Desktop: 우측 하단 플로팅 카드
        'md:inset-auto md:right-6 md:bottom-24 md:w-[380px] md:h-[min(640px,calc(100dvh-8rem))] md:p-0',
        'md:rounded-3xl md:border md:border-black/[0.05] md:shadow-[0_12px_48px_rgba(0,0,0,0.12)]',
        'md:slide-in-from-bottom-4 md:zoom-in-95 md:origin-bottom-right'
      )}
    >
      {/* Header */}
      <header className="shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-gray-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gray-100 text-gray-700 flex items-center justify-center shrink-0">
            <MessagesSquare className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-gray-900 tracking-tight leading-tight">실시간 채팅</h2>
            <ChatStatusLine status={status} onlineCount={onlineCount} myDisplayId={myDisplayId} />
          </div>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="채팅 닫기"
          className="p-2 -mr-1 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
        >
          <ChevronDown className="w-5 h-5 md:hidden" />
          <X className="w-4 h-4 hidden md:block" />
        </button>
      </header>

      {status === 'connecting' && isHistoryReady && (
        <div className="shrink-0 flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-800 text-[11px] font-medium border-b border-amber-100">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          연결이 끊어졌어요. 다시 연결하는 중입니다.
        </div>
      )}

      {status === 'unauthorized' && (
        <div className="shrink-0 flex items-center gap-3 px-4 py-2.5 bg-rose-50 border-b border-rose-100">
          <p className="flex-1 min-w-0 text-[11px] font-medium text-rose-700 leading-relaxed">
            {errorMessage ?? '인증이 만료되었어요.'} 다시 로그인하면 채팅에 참여할 수 있어요.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gray-900 hover:bg-black text-white shadow-xs cursor-pointer"
          >
            <LogIn className="w-3 h-3" />
            다시 로그인
          </button>
        </div>
      )}

      <ChatMessageList
        messages={visibleMessages}
        hasNextPage={hasNextPage}
        isLoadingHistory={isLoadingHistory}
        isHistoryReady={isHistoryReady}
        onLoadOlder={loadOlder}
        onRetry={retryMessage}
        onRemove={removeMessage}
      />

      <div className="border-t border-gray-100">
        <ChatComposer disabled={status !== 'connected' || !myDisplayId} onSend={sendMessage} />
      </div>
    </section>
  );
}

function ChatLauncher() {
  const { isOpen, unreadCount, toggle } = useChatStore(
    useShallow((s) => ({ isOpen: s.isOpen, unreadCount: s.unreadCount, toggle: s.toggle }))
  );

  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        onClick={toggle}
        aria-label={isOpen ? '채팅 닫기' : `실시간 채팅 열기${unreadCount ? ` (안 읽은 메시지 ${unreadCount}개)` : ''}`}
        aria-expanded={isOpen}
        className={cn(
          'fixed z-40 right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] md:right-6 md:bottom-6',
          'w-14 h-14 rounded-full bg-gray-900 hover:bg-black text-white flex items-center justify-center',
          'shadow-[0_8px_24px_rgba(0,0,0,0.18)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.24)] active:scale-95 transition-all duration-200 cursor-pointer',
          // 모바일에서는 패널이 화면을 덮으므로 런처를 숨긴다
          isOpen && 'max-md:hidden'
        )}
      >
        <span className="relative w-6 h-6">
          <MessagesSquare
            className={cn(
              'absolute inset-0 w-6 h-6 transition-all duration-200',
              isOpen ? 'opacity-0 rotate-45 scale-50' : 'opacity-100 rotate-0 scale-100'
            )}
          />
          <ChevronDown
            className={cn(
              'absolute inset-0 w-6 h-6 transition-all duration-200',
              isOpen ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-45 scale-50'
            )}
          />
        </span>
        {!isOpen && unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1.5 rounded-full bg-rose-500 text-[#fff] text-[10px] font-bold flex items-center justify-center ring-2 ring-main-background">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent side="left">{isOpen ? '채팅 닫기' : '실시간 채팅'}</TooltipContent>
    </Tooltip>
  );
}

function ChatWidget() {
  const isOpen = useChatStore((s) => s.isOpen);
  const close = useChatStore((s) => s.close);
  const connect = useChatStore((s) => s.connect);
  const disconnect = useChatStore((s) => s.disconnect);
  const isMobile = useIsMobile();

  // 로그인 레이아웃에 있는 동안만 연결한다. (로그아웃 → 언마운트 시 연결 종료 및 대화 초기화)
  useEffect(() => {
    connect();
    return disconnect;
  }, [connect, disconnect]);

  // ESC 로 닫기
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, close]);

  useLockBodyScroll(isOpen && isMobile);

  return (
    <>
      {isOpen && <ChatPanel />}
      <ChatLauncher />
    </>
  );
}

export default ChatWidget;
