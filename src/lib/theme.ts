import { create } from 'zustand';

export type Theme = 'light' | 'dark';

// index.html 의 인라인 스크립트와 같은 키. 저장값이 없으면 기기 설정(prefers-color-scheme)을 따른다.
const STORAGE_KEY = 'theme';
const THEME_COLOR: Record<Theme, string> = { light: '#F5F5F7', dark: '#0B0B0D' };

const readSaved = (): Theme | null => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
};

const systemTheme = (): Theme =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

const applyTheme = (theme: Theme) => {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  // 모바일 브라우저 주소창·설치한 앱의 상단바 색도 맞춘다.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
};

interface ThemeStore {
  theme: Theme;
  /** 사용자가 직접 고른 적이 있는지. 없으면 기기 설정이 바뀔 때 따라간다. */
  isExplicit: boolean;
  toggleTheme: () => void;
}

const initialTheme: Theme = readSaved() ?? systemTheme();
// public/theme-init.js 가 먼저 적용하지만, 그 파일을 받지 못했을 때도 화면과 상태가 어긋나지 않도록 한 번 더 맞춘다.
applyTheme(initialTheme);

export const useThemeStore = create<ThemeStore>()((set, get) => ({
  theme: initialTheme,
  isExplicit: readSaved() !== null,
  toggleTheme: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 저장 공간을 쓸 수 없으면(사생활 보호 모드 등) 이번 방문 동안만 적용한다.
    }
    applyTheme(next);
    set({ theme: next, isExplicit: true });
  },
}));

// 직접 고른 적이 없으면 기기의 다크모드 전환(예: 일몰 자동 전환)을 실시간으로 따라간다.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => {
  if (useThemeStore.getState().isExplicit) return;
  const theme: Theme = event.matches ? 'dark' : 'light';
  applyTheme(theme);
  useThemeStore.setState({ theme });
});
