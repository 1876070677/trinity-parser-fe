import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp } from 'lucide-react';

import { cn } from '@/lib/utils';

const MAX_LENGTH = 500;
const MAX_HEIGHT_PX = 120;

interface ChatComposerProps {
  disabled?: boolean;
  onSend: (content: string) => void;
}

function ChatComposer({ disabled, onSend }: ChatComposerProps) {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const canSend = !disabled && value.trim().length > 0;
  const isNearLimit = value.length > MAX_LENGTH * 0.8;

  // 내용에 맞춰 높이를 늘리되 MAX_HEIGHT_PX 를 넘으면 내부 스크롤.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [value]);

  const submit = () => {
    if (!canSend) return;
    onSend(value.trim());
    setValue('');
    textareaRef.current?.focus();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // 한글 조합 중 Enter 는 조합 확정이므로 전송하지 않는다.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="shrink-0 px-3 pt-2 pb-3 bg-white">
      <div
        className={cn(
          'flex items-end gap-2 bg-sub-background border border-black/[0.04] rounded-2xl pl-3.5 pr-1.5 py-1.5 transition-all duration-200',
          'focus-within:bg-white focus-within:border-gray-300 focus-within:ring-2 focus-within:ring-black/5',
          disabled && 'opacity-60'
        )}
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value.slice(0, MAX_LENGTH))}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          rows={1}
          maxLength={MAX_LENGTH}
          placeholder={disabled ? '연결을 기다리는 중...' : '메시지를 입력하세요'}
          aria-label="메시지 입력"
          // 모바일(iOS)은 16px 미만이면 포커스 시 확대되므로 text-base 유지
          className="flex-1 min-w-0 self-center bg-transparent border-none outline-none resize-none py-1.5 text-base md:text-[13px] leading-relaxed text-gray-800 placeholder:text-gray-400 disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label="전송"
          className="w-8 h-8 shrink-0 rounded-xl flex items-center justify-center bg-gray-900 hover:bg-black text-white shadow-xs active:scale-95 transition-all duration-200 disabled:opacity-25 disabled:active:scale-100 cursor-pointer disabled:cursor-not-allowed"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      </div>
      <div className="flex items-center justify-between px-1 pt-1.5">
        <span className="hidden md:inline text-[10px] text-gray-400">Enter 전송 · Shift + Enter 줄바꿈</span>
        <span className={cn('ml-auto text-[10px] font-mono', isNearLimit ? 'text-rose-500' : 'text-gray-400')}>
          {value.length} / {MAX_LENGTH}
        </span>
      </div>
    </form>
  );
}

export default ChatComposer;
