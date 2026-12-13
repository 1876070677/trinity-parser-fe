import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { AlertCircle, ArrowDown, Loader2, RotateCw, Trash2 } from 'lucide-react';

import { ChatMessage } from '@/common/types/chat';
import { cn } from '@/lib/utils';

/** 같은 사람이 이 시간 안에 연달아 보낸 메시지는 한 묶음으로 보여준다. */
const GROUP_WINDOW_MS = 3 * 60_000;
/** 바닥에서 이 정도 이내면 "맨 아래를 보고 있다"고 간주한다. */
const AT_END_THRESHOLD_PX = 80;
/** 위에서 이 개수 이내의 행이 보이면 이전 대화를 불러온다. */
const LOAD_OLDER_ROW_THRESHOLD = 3;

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

/** 가상 스크롤의 한 행. 묶음/날짜 구분 여부는 앞뒤 메시지로 미리 계산해 둔다. */
type Row =
  | { kind: 'retention'; key: string }
  | {
      kind: 'message';
      key: string;
      message: ChatMessage;
      showDate: boolean;
      isFirstInGroup: boolean;
      isLastInGroup: boolean;
    };

/** 이전 마지막 키가 여전히 목록에 있을 때만 "뒤에 붙은 것"이다. (삭제·정리와 구분) */
const isAppendedAfter = (rows: Row[], prevKey: string | undefined, key: string | undefined) =>
  !!prevKey && key !== prevKey && rows.some((row) => row.key === prevKey);

function Avatar() {
  return (
    <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 shadow-2xs bg-white text-gray-700 border border-gray-200/60">
      학우
    </div>
  );
}

interface MessageRowProps {
  row: Extract<Row, { kind: 'message' }>;
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
}

function MessageRow({ row, onRetry, onRemove }: MessageRowProps) {
  const { message, showDate, isFirstInGroup, isLastInGroup } = row;
  const { isMine } = message;

  return (
    // 가상 스크롤은 요소 높이로 위치를 계산하므로 간격은 margin 이 아니라 padding 으로 준다.
    <div className={isFirstInGroup ? 'pt-3' : 'pt-1'}>
      {showDate && (
        <div className="flex items-center gap-3 pt-1 pb-2">
          <div className="flex-1 h-px bg-gray-200/70" />
          <span className="text-[10px] font-medium text-gray-400">{formatDate(message.createdAt)}</span>
          <div className="flex-1 h-px bg-gray-200/70" />
        </div>
      )}
      <div className={cn('flex items-end gap-2', isMine ? 'justify-end' : 'justify-start')}>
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
                isMine ? 'bg-gray-900 text-white' : 'bg-sub-background text-gray-800 border border-black/[0.04]',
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
              <time dateTime={message.createdAt} className="text-[10px] text-gray-400 whitespace-nowrap shrink-0 mb-0.5">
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
  /** 처음 맨 아래로 내려가기 전에는 맨 위가 보이므로, 그동안 이전 대화를 불러오지 않는다. */
  const [isPositioned, setIsPositioned] = useState(false);
  const [hasNewBelow, setHasNewBelow] = useState(false);

  const rows = useMemo<Row[]>(() => {
    const result: Row[] = [];
    if (isHistoryReady && !hasNextPage && messages.length > 0) {
      result.push({ kind: 'retention', key: 'retention' });
    }
    messages.forEach((message, index) => {
      const prev = messages[index - 1];
      const next = messages[index + 1];
      const showDate = !prev || !isSameDay(prev.createdAt, message.createdAt);
      result.push({
        kind: 'message',
        key: message.id,
        message,
        showDate,
        isFirstInGroup: showDate || !isGrouped(prev, message),
        isLastInGroup: !isGrouped(message, next),
      });
    });
    return result;
  }, [messages, hasNextPage, isHistoryReady]);

  // anchorTo 'end': 위에 이전 대화가 붙거나 행 높이가 바뀌어도 보던 위치(또는 맨 아래)를 유지한다.
  // followOnAppend: 맨 아래를 보고 있을 때 새 메시지가 오면 따라 내려간다.
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 52,
    getItemKey: (index) => rows[index].key,
    overscan: 8,
    paddingStart: 12,
    paddingEnd: 16,
    anchorTo: 'end',
    followOnAppend: true,
    scrollEndThreshold: AT_END_THRESHOLD_PX,
    onChange: (instance) => {
      if (instance.isAtEnd()) setHasNewBelow(false);
    },
  });

  const virtualItems = virtualizer.getVirtualItems();

  // 처음 메시지가 채워지면(패널을 열 때 포함) 맨 아래에서 시작한다.
  const hasRows = rows.length > 0;
  useLayoutEffect(() => {
    // 목록이 비워지면(ANCHOR_NOT_FOUND 로 처음부터 다시 불러올 때) 다시 맨 아래에서 시작하도록 되돌린다.
    if (!hasRows) {
      setIsPositioned(false);
      return;
    }
    if (isPositioned) return;
    virtualizer.scrollToEnd({ onSettled: () => setIsPositioned(true) });
  }, [hasRows, isPositioned, virtualizer]);

  // 아래에 새 메시지가 붙었을 때: 맨 아래를 보고 있으면 followOnAppend 가 처리한다.
  // 위로 올려 보던 중이라면, 내가 보낸 것은 내려가 보여주고 남의 것은 안내 버튼만 띄운다.
  // 서버 확인 전/실패한 내 메시지(pending)는 항상 맨 아래에 붙어 있어, 새 서버 메시지는 그 위에 끼어든다.
  // 그래서 "마지막 행"과 "마지막 서버 메시지"를 따로 지켜본다.
  const lastKey = rows[rows.length - 1]?.key;
  const lastConfirmed = useMemo(() => {
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i];
      if (row.kind === 'message' && !row.message.status) return row;
    }
    return undefined;
  }, [rows]);
  const lastConfirmedKey = lastConfirmed?.key;

  // 내가 방금 보낸(또는 재전송한) 메시지가 맨 아래에 붙었다 → 내려가서 보여준다.
  const prevLastKeyRef = useRef(lastKey);
  useEffect(() => {
    const prevLastKey = prevLastKeyRef.current;
    prevLastKeyRef.current = lastKey;
    if (!isPositioned || !isAppendedAfter(rows, prevLastKey, lastKey) || virtualizer.isAtEnd()) return;
    const last = rows[rows.length - 1];
    if (last.kind === 'message' && last.message.status === 'sending') virtualizer.scrollToEnd();
  }, [lastKey, rows, isPositioned, virtualizer]);

  // 서버 메시지가 새로 붙었다 → 내 것이면 내려가고, 남의 것이면 안내 버튼.
  const prevLastConfirmedKeyRef = useRef(lastConfirmedKey);
  useEffect(() => {
    const prevKey = prevLastConfirmedKeyRef.current;
    prevLastConfirmedKeyRef.current = lastConfirmedKey;
    if (!isPositioned || !lastConfirmed || !isAppendedAfter(rows, prevKey, lastConfirmedKey) || virtualizer.isAtEnd()) return;
    if (lastConfirmed.message.isMine) virtualizer.scrollToEnd();
    else setHasNewBelow(true);
  }, [lastConfirmedKey, lastConfirmed, rows, isPositioned, virtualizer]);

  // 맨 위 근처의 행이 보이면 이전 대화를 불러온다. (불러온 뒤에도 여전히 보이면 다시 트리거)
  const firstVisibleIndex = virtualItems[0]?.index;
  useEffect(() => {
    if (!isPositioned || !hasNextPage || isLoadingHistory || firstVisibleIndex === undefined) return;
    if (firstVisibleIndex <= LOAD_OLDER_ROW_THRESHOLD) onLoadOlder();
  }, [firstVisibleIndex, isPositioned, hasNextPage, isLoadingHistory, rows.length, onLoadOlder]);

  const isInitialLoading = !isHistoryReady && messages.length === 0;

  return (
    <div className="relative flex-1 min-h-0">
      <div
        ref={scrollRef}
        // role="log"/aria-live 는 쓰지 않는다. 가상 스크롤은 스크롤할 때마다 행을 새로 붙이므로
        // 스크린리더가 지난 메시지를 새 메시지처럼 읽게 된다.
        className="h-full overflow-y-auto overscroll-contain px-4"
      >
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

        {hasRows && (
          <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
            {virtualItems.map((item) => {
              const row = rows[item.index];
              return (
                <div
                  key={item.key}
                  ref={virtualizer.measureElement}
                  data-index={item.index}
                  className="absolute top-0 left-0 w-full"
                  style={{ transform: `translateY(${item.start}px)` }}
                >
                  {row.kind === 'retention' ? (
                    <div className="flex justify-center pb-1">
                      <span className="text-[11px] text-gray-500 bg-gray-100/80 px-3 py-1.5 rounded-full">
                        대화는 최근 7일까지만 보관돼요
                      </span>
                    </div>
                  ) : (
                    <MessageRow row={row} onRetry={onRetry} onRemove={onRemove} />
                  )}
                </div>
              );
            })}
          </div>
        )}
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
          onClick={() => {
            virtualizer.scrollToEnd({ behavior: 'smooth' });
            setHasNewBelow(false);
          }}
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
