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