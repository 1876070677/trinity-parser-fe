import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs';
import path from 'path';

export default defineConfig(({ mode }) => {
  const isDev = mode === 'development';
  const env = loadEnv(mode, process.cwd());
  const PROD_ORIGIN = 'https://trinity.dobby.kr';
  // 모든 백엔드 경로는 항상 프록시한다(같은 origin 으로 보여야 CORS·로그인 쿠키 문제가 없음). 대상만 바꿀 수 있다.
  const API_TARGET = env.VITE_API_URL || PROD_ORIGIN;
  const CHAT_TARGET = env.VITE_CHAT_URL || PROD_ORIGIN;
  const hasHttpsCert =
    fs.existsSync('./mkcert/localhost+1-key.pem') &&
    fs.existsSync('./mkcert/localhost+1.pem');
  return {
    base: '/',
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // 자주 바뀌지 않는 라이브러리를 앱 코드와 다른 파일로 나눈다. 앱 코드만 바뀐 배포에서는 브라우저 캐시를 그대로 쓴다.
          // 여기서 묶지 않은 라이브러리(socket.io, react-virtual 등)는 그것을 쓰는 페이지/레이아웃 파일에 함께 들어가,
          // 필요한 화면에 들어갈 때만 받는다.
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/.test(id)) {
              return 'react-vendor';
            }
            if (/[\\/]node_modules[\\/]@tanstack[\\/](react-query|query-core)[\\/]/.test(id)) {
              return 'query-vendor';
            }
            // 채팅·방명록이 함께 쓰는 가상 스크롤. 이름만 붙인 것이며, 로그인 화면에서는 받지 않는다.
            if (/[\\/]node_modules[\\/]@tanstack[\\/](react-virtual|virtual-core)[\\/]/.test(id)) {
              return 'virtual-vendor';
            }
          },
        },
      },
    },
    server: {
      ...(isDev && {
        ...(hasHttpsCert && {
          https: {
            key: fs.readFileSync('./mkcert/localhost+1-key.pem'),
            cert: fs.readFileSync('./mkcert/localhost+1.pem'),
          },
        }),
        proxy: {
          '/api': {
            target: API_TARGET,
            changeOrigin: true,
            secure: false,
          },
          '/uploads': {
            target: API_TARGET,
            changeOrigin: true,
            secure: false,
          },
          // 채팅(socket.io). 네임스페이스(/chat)는 경로가 아니라 패킷에 실리므로 /socket.io 만 넘긴다.
          '/socket.io': {
            target: CHAT_TARGET,
            changeOrigin: true,
            secure: false,
            ws: true,
          },
        }
      })
    }
  }
});