import { io, type Socket } from 'socket.io-client';

import { ClientToServerEvents, ServerToClientEvents } from '@/common/types/chat';

export type ChatSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

// 항상 현재 origin 의 /socket.io 로 붙는다. 개발 중에는 vite 프록시가 VITE_CHAT_URL(없으면 운영 서버)로 넘긴다.
export const createChatSocket = (): ChatSocket =>
  io('/chat', {
    // 함수로 넘기면 재연결 때마다 최신 토큰을 읽는다.
    auth: (cb) => cb({ token: localStorage.getItem('accessToken') }),
    transports: ['websocket'],
    autoConnect: false,
  });
