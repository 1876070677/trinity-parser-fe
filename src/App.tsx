import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import PageErrorBoundary from '@/components/PageErrorBoundary';
import PageLoading from '@/components/PageLoading';
import { TooltipProvider } from '@/components/ui/tooltip';

// 페이지 단위로 나눠 불러온다. 로그인 화면에서는 대시보드·채팅(socket.io)·가상 스크롤 코드를 받지 않는다.
// MainLayout 에 채팅 위젯이 들어 있으므로 레이아웃도 함께 나눈다.
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const MainLayout = lazy(() => import('@/layouts/MainLayout'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const ArchivePage = lazy(() => import('@/pages/ArchivePage'));

function App() {
  return (
    <TooltipProvider>
      <BrowserRouter>
        {/* 레이아웃 코드를 받는 동안(로그인 직후 등)은 화면 전체 로딩. 페이지 간 이동은 MainLayout 안의 Suspense 가 맡는다.
            레이아웃·로그인 페이지 코드를 받지 못하면 화면 전체를 안내 화면으로 바꾼다. */}
        <PageErrorBoundary fullScreen>
          <Suspense fallback={<PageLoading fullScreen />}>
            <Routes>
              <Route path="/" element={<LoginPage />} />
              <Route element={<MainLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/archive" element={<ArchivePage />} />
              </Route>
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </PageErrorBoundary>
      </BrowserRouter>
    </TooltipProvider>
  )
}

export default App
