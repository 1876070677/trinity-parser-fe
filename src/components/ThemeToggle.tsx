import { Moon, Sun } from 'lucide-react';

import { cn } from '@/lib/utils';
import { useThemeStore } from '@/lib/theme';

function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useThemeStore();
  const isDark = theme === 'dark';
  const label = isDark ? '라이트 모드로 전환' : '다크 모드로 전환';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn(
        'p-2 rounded-lg text-gray-700 border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer',
        className
      )}
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}

export default ThemeToggle;
