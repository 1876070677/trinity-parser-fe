import { create } from 'zustand';

// Chrome·Edge·삼성 인터넷이 설치 가능하다고 판단하면 보내는 이벤트. 표준 타입에 아직 없어서 직접 정의한다.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  // iOS Safari 는 display-mode 대신 이 값을 쓴다.
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** iOS 는 설치 이벤트가 없어 공유 메뉴의 '홈 화면에 추가'로 안내해야 한다. */
export const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

interface InstallStore {
  deferredPrompt: BeforeInstallPromptEvent | null;
  installed: boolean;
  promptInstall: () => Promise<void>;
}

export const useInstallStore = create<InstallStore>()((set, get) => ({
  deferredPrompt: null,
  installed: isStandalone(),
  promptInstall: async () => {
    const event = get().deferredPrompt;
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    // 한 번 쓴 이벤트는 다시 쓸 수 없다. 거절했으면 브라우저가 나중에 다시 보내 준다.
    set({ deferredPrompt: null, installed: outcome === 'accepted' });
  },
}));

/** 앱 시작 시 한 번 호출. 설치 이벤트를 붙잡아 두고, 배포 빌드에서만 서비스 워커를 등록한다. */
export const setupPwa = () => {
  window.addEventListener('beforeinstallprompt', (event) => {
    // 브라우저 기본 배너 대신 헤더의 '앱 설치' 버튼으로 띄운다.
    event.preventDefault();
    useInstallStore.setState({ deferredPrompt: event as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => {
    useInstallStore.setState({ deferredPrompt: null, installed: true });
  });

  // 개발 서버에서는 등록하지 않는다(코드 수정이 캐시에 가려지지 않도록).
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // 등록에 실패해도 웹사이트로는 그대로 쓸 수 있다.
      });
    });
  }
};
