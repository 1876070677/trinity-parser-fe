/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** /api·/uploads 프록시 대상 (예: http://localhost:3000). 비우면 운영 서버. */
  readonly VITE_API_URL?: string;
  /** /socket.io(채팅) 프록시 대상 (예: http://localhost:3002). 비우면 운영 서버. */
  readonly VITE_CHAT_URL?: string;
}
