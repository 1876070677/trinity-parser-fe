import { Suspense, useState, type ComponentType } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, FlaskConical, FolderOpen, LogOut, Menu, Users, X, type LucideProps } from 'lucide-react';

import ChatWidget from '@/components/chat/ChatWidget';
import InstallAppButton from '@/components/InstallAppButton';
import ThemeToggle from '@/components/ThemeToggle';
import PageErrorBoundary from '@/components/PageErrorBoundary';
import PageLoading from '@/components/PageLoading';
import { useLogout, useUserInfo } from '@/reactQuery/userQuery';
import { DEMO_SUBJECTS, exitDemoMode, isDemoMode } from '@/lib/demo';

const NAV_ITEMS: { to: string; label: string; icon: ComponentType<LucideProps> }[] = [
  { to: '/dashboard', label: '대시보드', icon: BookOpen },
  { to: '/about', label: 'About', icon: Users },
  { to: '/archive', label: 'Archive', icon: FolderOpen },
];

const activeClass = (isActive: boolean) =>
  isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100';

function MainLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // state.
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // 데모 여부는 로그인 화면에서 정해져 들어오므로 레이아웃이 떠 있는 동안 바뀌지 않는다.
  const [isDemo] = useState(isDemoMode);

  // query.
  const { data: userInfo } = useUserInfo();
  const { mutate: logout } = useLogout();

  const handleLogout = () => {
    logout(undefined, {
      onSettled: () => {
        exitDemoMode();
        navigate('/');
      },
    });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-main-background">
      <header className="bg-white border-b border-gray-200 shrink-0 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="cursor-pointer" onClick={() => navigate('/dashboard')}>
                <div className="text-2xl text-gray-900 font-bold tracking-tight">Trinity Parser</div>
                <p className="text-sm text-gray-500 mt-0.5">
                  {userInfo?.userNm ? `${userInfo.userNm}님, 환영합니다.` : '가톨릭대학교 포털 파서'}
                </p>
              </div>

              <nav className="hidden lg:flex items-center gap-1 ml-6">
                {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      `px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${activeClass(isActive)}`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <InstallAppButton />
              <ThemeToggle />

              {/* Mobile Menu Toggle */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden p-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="메뉴 열기"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-gray-700 border border-gray-200 hover:bg-gray-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">로그아웃</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-gray-200 bg-white">
            <nav className="px-4 py-2 space-y-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${activeClass(isActive)}`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
        )}
      </header>

      {isDemo && (
        <div role="status" className="bg-amber-50 border-b border-amber-100 text-amber-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="flex items-center gap-1.5 font-bold">
              <FlaskConical className="w-3.5 h-3.5" />
              데모 모드
            </span>
            <span>예시 데이터입니다. 조회해 볼 수 있는 과목 코드:</span>
            <span className="font-mono font-semibold">
              {DEMO_SUBJECTS.map((s) => s.sujtNo).join(' · ')}
            </span>
            <span className="text-amber-800/70">(분반은 아무 값이나)</span>
            <button
              type="button"
              onClick={handleLogout}
              className="ml-auto font-semibold underline underline-offset-2 hover:opacity-70 cursor-pointer"
            >
              데모 종료
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col min-h-0">
        {/* 페이지 코드를 받는 동안 헤더·채팅은 그대로 두고 본문만 로딩으로 바꾼다.
            불러오기에 실패하면 본문만 안내 화면으로 바꾸고, 다른 페이지로 이동하면(key) 다시 시도한다. */}
        <PageErrorBoundary key={pathname}>
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </PageErrorBoundary>
      </main>

      {/* 채팅은 실제 사용자들과 이어지므로 데모에서는 숨긴다. */}
      {!isDemo && <ChatWidget />}
    </div>
  );
}

export default MainLayout;
