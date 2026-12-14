import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';

import { isIos, useInstallStore } from '@/lib/pwa';

/**
 * 홈 화면에 앱으로 설치하는 버튼.
 * - Chrome·Edge·삼성 인터넷(안드로이드·PC): 브라우저의 설치 창을 띄운다.
 * - iOS Safari: 설치 창을 띄울 방법이 없어 '공유 → 홈 화면에 추가' 순서를 안내한다.
 * - 이미 앱으로 열었거나 설치할 수 없는 브라우저면 보이지 않는다.
 */
function InstallAppButton() {
  const { deferredPrompt, installed, promptInstall } = useInstallStore();
  const [showIosGuide, setShowIosGuide] = useState(false);
  const ios = isIos();

  if (installed || (!deferredPrompt && !ios)) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => (deferredPrompt ? promptInstall() : setShowIosGuide((v) => !v))}
        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gray-700 border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
        aria-haspopup={ios && !deferredPrompt ? "dialog" : undefined}
        aria-expanded={ios && !deferredPrompt ? showIosGuide : undefined}
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">앱 설치</span>
      </button>

      {showIosGuide && (
        <div
          role="dialog"
          aria-label="홈 화면에 추가하는 방법"
          className="fixed left-4 right-4 top-20 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-64 bg-white border border-gray-200 rounded-2xl shadow-lg p-4 z-40 text-xs text-gray-700 space-y-2"
        >
          <div className="flex items-center justify-between">
            <p className="font-bold text-gray-900">홈 화면에 추가하기</p>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              aria-label="닫기"
              className="p-1 rounded-md text-gray-400 hover:bg-gray-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <ol className="list-decimal list-inside space-y-1 leading-relaxed">
            <li>
              Safari 하단의 공유 버튼 <Share className="inline w-3.5 h-3.5 -mt-0.5" /> 을 누릅니다.
            </li>
            <li>'홈 화면에 추가'를 고릅니다.</li>
            <li>오른쪽 위 '추가'를 누르면 완료됩니다.</li>
          </ol>
        </div>
      )}
    </div>
  );
}

export default InstallAppButton;
