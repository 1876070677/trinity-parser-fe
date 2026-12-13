import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowDown, Loader2, RotateCw, Trash2 } from 'lucide-react';

import { ChatMessage } from '@/common/types/chat';
import { cn } from '@/lib/utils';

/** 같은 사람이 이 시간 안에 연달아 보낸 메시지는 한 묶음으로 보여준다. */
const GROUP_WINDOW_MS = 3 * 60_000;
/** 바닥에서 이 정도 이내면 "맨 아래를 보고 있다"고 간주한다. */
const STICKY_THRESHOLD_PX = 80;

const isSameDay = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString();

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });

const isGrouped = (prev: ChatMessage | undefined, cur: ChatMessage | undefined) =>
  !!prev &&
  !!cur &&
  prev.senderId === cur.senderId &&
  isSameDay(prev.createdAt, cur.createdAt) &&
  new Date(cur.createdAt).getTime() - new Date(prev.createdAt).getTime() < GROUP_WINDOW_MS;

function Avatar() {
  return (
    <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 shadow-2xs bg-white text-gray-700 border border-gray-200/60">
      학우
    </div>
  );
}

interface ChatMessageListProps {
  messages: ChatMessage[];
  hasNextPage: boolean;
  isLoadingHistory: boolean;
  isHistoryReady: boolean;
  onLoadOlder: () => void;
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
}

function ChatMessageList({
  messages,
  hasNextPage,
  isLoadingHistory,
  isHistoryReady,
  onLoadOlder,
  onRetry,
  onRemove,
}: ChatMessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);
  const snapshotRef = useRef<{ firstId?: string; lastId?: string; length: number; scrollHeight: number }>({
    length: 0,
    scrollHeight: 0,
  });
  const [hasNewBelow, setHasNewBelow] = useState(false);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    setHasNewBelow(false);
  }, []);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < STICKY_THRESHOLD_PX;
    isAtBottomRef.current = atBottom;
    if (atBottom) setHasNewBelow(false);
  };

  // 메시지 변화에 따른 스크롤 처리
  // - 처음 채워질 때: 맨 아래로
  // - 위에 이전 대화가 붙었을 때: 보고 있던 위치 유지
  // - 아래에 새 메시지가 왔을 때: 내가 보냈거나 바닥을 보고 있으면 따라 내려가고, 아니면 안내 버튼
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const prev = snapshotRef.current;
    const firstId = messages[0]?.id;
    const lastId = messages[messages.length - 1]?.id;

    if (!prev.lastId) {
      el.scrollTop = el.scrollHeight;
    } else {
      if (prev.firstId && firstId !== prev.firstId) {
        el.scrollTop += el.scrollHeight - prev.scrollHeight;
      }
      if (lastId !== prev.lastId && messages.length > prev.length) {
        const last = messages[messages.length - 1];
        if (isAtBottomRef.current || last.isMine) scrollToBottom();
        else setHasNewBelow(true);
      }
    }

    snapshotRef.current = { firstId, lastId, length: messages.length, scrollHeight: el.scrollHeight };
  }, [messages, scrollToBottom]);

  // 맨 위에 닿으면 이전 대화를 불러온다. (불러온 뒤에도 보이면 observer 재생성으로 다시 트리거)
  useEffect(() => {
    const root = scrollRef.current;
    const target = topSentinelRef.current;
    if (!root || !target || !hasNextPage || isLoadingHistory) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) onLoadOlder();
      },
      { root, rootMargin: '200px 0px 0px 0px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasNextPage, isLoadingHistory, messages.length, onLoadOlder]);

  const isInitialLoading = !isHistoryReady && messages.length === 0;

  return (
    <div className="relative flex-1 min-h-0">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-label="채팅 메시지"
        className="h-full overflow-y-auto overscroll-contain px-4 py-4"
      >
        <div ref={topSentinelRef} className="h-px" />

        {isHistoryReady && !hasNextPage && messages.length > 0 && (
          <div className="flex justify-center mb-3">
            <span className="text-[11px] text-gray-500 bg-gray-100/80 px-3 py-1.5 rounded-full">
              대화는 최근 7일까지만 보관돼요
            </span>
          </div>
        )}

        {isInitialLoading && (
          <div className="h-full flex items-center justify-center">
            <div className="text-center space-y-2">
              <div className="w-7 h-7 rounded-full border-2 border-gray-900 border-t-transparent animate-spin mx-auto" />
              <p className="text-xs text-gray-400 font-medium">대화를 불러오는 중...</p>
            </div>
          </div>
        )}

        {!isInitialLoading && messages.length === 0 && (
          <div className="h-full flex items-center justify-center">
            <p className="text-xs text-gray-400 font-medium">아직 메시지가 없어요. 첫 인사를 건네보세요!</p>
          </div>
        )}

        {messages.map((message, index) => {
          const prev = messages[index - 1];
          const next = messages[index + 1];
          const showDate = !prev || !isSameDay(prev.createdAt, message.createdAt);
          const { isMine } = message;
          const isFirstInGroup = showDate || !isGrouped(prev, message);
          const isLastInGroup = !isGrouped(message, next);

          return (
            <Fragment key={message.id}>
              {showDate && (
                <div className="flex items-center gap-3 my-4">
                  <div className="flex-1 h-px bg-gray-200/70" />
                  <span className="text-[10px] font-medium text-gray-400">{formatDate(message.createdAt)}</span>
                  <div className="flex-1 h-px bg-gray-200/70" />
                </div>
              )}
              <div
                className={cn(
                  'flex items-end gap-2',
                  isMine ? 'justify-end' : 'justify-start',
                  isFirstInGroup ? 'mt-3' : 'mt-1'
                )}
              >
                {/* 상대방 아바타 자리 (묶음의 첫 메시지에만 표시, 나머지는 정렬용 여백) */}
                {!isMine && <div className="w-7 shrink-0 self-start">{isFirstInGroup && <Avatar />}</div>}

                <div className={cn('flex flex-col min-w-0 max-w-[75%]', isMine ? 'items-end' : 'items-start')}>
                  {!isMine && isFirstInGroup && (
                    <span className="text-[11px] font-bold text-gray-900 mb-1 pl-0.5">{message.senderName}</span>
                  )}

                  <div className={cn('flex items-end gap-1.5', isMine && 'flex-row-reverse')}>
                    {/* content 는 서버 원문이므로 반드시 텍스트로만 렌더링 (innerHTML 금지) */}
                    <p
                      className={cn(
                        'px-3.5 py-2 text-[13px] leading-relaxed whitespace-pre-line break-words [overflow-wrap:anywhere] rounded-2xl',
                        isMine
                          ? 'bg-gray-900 text-white'
                          : 'bg-sub-background text-gray-800 border border-black/[0.04]',
                        isMine && isFirstInGroup && 'rounded-tr-md',
                        !isMine && isFirstInGroup && 'rounded-tl-md',
                        message.status === 'sending' && 'opacity-60'
                      )}
                    >
                      {message.content}
                    </p>

                    {message.status === 'sending' && (
                      <Loader2 className="w-3 h-3 text-gray-400 animate-spin shrink-0 mb-1" aria-label="전송 중" />
                    )}
                    {isLastInGroup && !message.status && (
                      <time
                        dateTime={message.createdAt}
                        className="text-[10px] text-gray-400 whitespace-nowrap shrink-0 mb-0.5"
                      >
                        {formatTime(message.createdAt)}
                      </time>
                    )}
                  </div>

                  {message.status === 'failed' && (
                    <div className="flex flex-wrap items-center justify-end gap-1 mt-1">
                      <span className="flex items-center gap-1 text-[10px] font-medium text-rose-500 mr-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        {message.error ?? '전송 실패'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRetry(message.id)}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-gray-600 bg-white border border-gray-200/60 hover:bg-gray-50 shadow-2xs cursor-pointer"
                      >
                        <RotateCw className="w-2.5 h-2.5" />
                        재전송
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(message.id)}
                        aria-label="메시지 삭제"
                        className="p-1 rounded-md text-gray-400 hover:text-rose-500 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>

      {/* 스크롤 높이 계산에 영향을 주지 않도록 오버레이로 띄운다 */}
      {isLoadingHistory && messages.length > 0 && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur text-[11px] text-gray-500 border border-gray-200/70 shadow-2xs">
          <Loader2 className="w-3 h-3 animate-spin" />
          이전 대화 불러오는 중
        </div>
      )}

      {hasNewBelow && (
        <button
          type="button"
          onClick={() => scrollToBottom()}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 pl-3 pr-3.5 py-1.5 rounded-full bg-white text-[11px] font-semibold text-gray-700 border border-gray-200/70 shadow-[0_4px_16px_rgba(0,0,0,0.08)] hover:bg-gray-50 animate-in fade-in-0 slide-in-from-bottom-2 cursor-pointer"
        >
          <ArrowDown className="w-3 h-3" />
          새 메시지
        </button>
      )}
    </div>
  );
}

export default ChatMessageList;
