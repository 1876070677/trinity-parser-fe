import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';

const MAX_LENGTH = 300;

interface GuestbookComposerProps {
  /** 등록 요청. 성공하면 onSuccess 를 불러 입력창을 비운다. */
  onSubmit: (content: string, onSuccess: () => void) => void;
}

function GuestbookComposer({ onSubmit }: GuestbookComposerProps) {
  const [newMessage, setNewMessage] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    onSubmit(newMessage, () => setNewMessage(''));
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="shrink-0 bg-sub-background border border-black/[0.04] p-3.5 rounded-2xl focus-within:bg-white focus-within:border-gray-300 focus-within:ring-2 focus-within:ring-black/5 focus-within:shadow-xs transition-all duration-200"
    >
      <textarea
        value={newMessage}
        onChange={(e) => setNewMessage(e.target.value.slice(0, MAX_LENGTH))}
        placeholder={`따뜻한 응원이나 의견을 남겨주세요... (최대 ${MAX_LENGTH}자)`}
        maxLength={MAX_LENGTH}
        rows={2}
        className="w-full bg-transparent border-none outline-none resize-none text-xs text-gray-800 placeholder-gray-400 focus:ring-0 p-0 leading-relaxed font-medium"
      />
      <div className="flex items-center justify-between pt-2 border-t border-gray-200/60 mt-1.5">
        <span className="text-[11px] font-mono text-gray-400">
          {newMessage.length} / {MAX_LENGTH}자
        </span>
        <button
          type="submit"
          disabled={!newMessage.trim()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-gray-900 hover:bg-black disabled:opacity-30 text-white shadow-xs active:scale-95 transition-all duration-200 cursor-pointer disabled:cursor-not-allowed"
        >
          <span>등록</span>
          <Send className="w-3 h-3" />
        </button>
      </div>
    </form>
  );
}

export default GuestbookComposer;
