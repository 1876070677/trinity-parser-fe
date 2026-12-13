import { QueryClient, QueryCache, MutationCache } from '@tanstack/react-query';

import { BASE_URL } from '@/common/const';
import { HttpError } from '@/lib/httpError';

const LOGIN_PATH = '/';

const handleAuthError = async (error: unknown) => {
  // 이미 로그인 페이지면 아무것도 하지 않는다. 로그인 페이지도 API 를 부르므로, 서버가 내려가 500 이 나면
  // 로그아웃 → 로그인 페이지로 이동 → 다시 500 … 으로 새로고침이 무한 반복된다.
  if (window.location.pathname === LOGIN_PATH) return;

  if (error instanceof HttpError && (error.status === 401 || error.status === 500)) {
    localStorage.clear();
    try {
      await fetch(`${BASE_URL}/api/logout`, { method: 'POST' });
    } catch {
      // logout 요청 실패해도 리다이렉트 진행
    }
    window.location.href = LOGIN_PATH;
  }
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: handleAuthError,
  }),
  mutationCache: new MutationCache({
    onError: handleAuthError,
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5분
      retry: (failureCount, error) => {
        // 401, 500 에러는 retry 하지 않음
        if (error && typeof error === 'object' && 'status' in error) {
          const status = (error as { status: number }).status;
          if (status === 401 || status === 500 || status === 404) return false;
        }
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});