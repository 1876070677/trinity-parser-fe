// ---------- 서버 명세 (socket.io /chat) ----------

/** 서버가 보내는 메시지 원본. content 는 이스케이프되지 않은 원문이므로 반드시 텍스트로만 렌더링한다. */
export interface ServerChatMessage {
  id: string;
  /** 8자리 hex. 한국 시간 자정마다 바뀐다. */
  displayId: string;
  content: string;
  /** ISO 8601 (UTC) */
  createdAt: string;
}

export type ChatAckErrorCode = 'ANCHOR_NOT_FOUND';

/** 인증 실패 시 connect_error 의 err.data */
export interface ChatConnectErrorData {
  code?: 'UNAUTHORIZED';
}

export type ChatAck<T> =
  | { success: true; data: T }
  | { success: false; message: string; code?: ChatAckErrorCode };

export interface ChatHistoryRequest {
  cursor?: string;
  limit?: number;
}

export interface ChatHistoryResponse {
  /** 최신순(내림차순) */
  data: ServerChatMessage[];
  meta: { hasNextPage: boolean; nextCursor: string | null };
}

export interface ChatHistorySinceRequest {
  /** 화면에 있는 가장 최신 메시지 id */
  afterId: string;
  limit?: number;
}

export interface ChatHistorySinceResponse {
  /** 오래된 순(오름차순) */
  data: ServerChatMessage[];
  meta: { hasMore: boolean };
}

export interface ServerToClientEvents {
  /** 접속 시, 그리고 한국 시간 자정마다 새 displayId 로 다시 온다. */
  session: (payload: { displayId: string }) => void;
  message: (message: ServerChatMessage) => void;
  /** 토큰 만료 직전에 오고, 직후 서버가 연결을 끊는다(io server disconnect → 자동 재연결 없음). */
  error: (payload: { message: string; code: 'TOKEN_EXPIRED' }) => void;
  /** 접속자 수(uid 기준). 접속/퇴장 시 1초 단위로 묶여 온다. 첫 수신은 접속 약 1초 뒤. */
  presence: (payload: { count: number }) => void;
}

export interface ClientToServerEvents {
  message: (payload: { content: string }, ack: (res: ChatAck<ServerChatMessage>) => void) => void;
  history: (payload: ChatHistoryRequest, ack: (res: ChatAck<ChatHistoryResponse>) => void) => void;
  'history:since': (payload: ChatHistorySinceRequest, ack: (res: ChatAck<ChatHistorySinceResponse>) => void) => void;
}

// ---------- 화면용 ----------

/**
 * - connecting: 최초 연결 또는 자동 재연결 중
 * - unauthorized: 인증 실패/토큰 만료로 서버가 끊음 (자동 재연결 안 됨, 재로그인 필요)
 */
export type ChatConnectionStatus = 'connecting' | 'connected' | 'unauthorized';

export type ChatMessageStatus = 'sending' | 'failed';

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  createdAt: string;
  isMine: boolean;
  /** 서버 확인 전인 내 메시지에만 존재 */
  status?: ChatMessageStatus;
  /** 전송 실패 사유 */
  error?: string;
  /** ack 시간 초과로 실패 처리됨. 서버엔 실제로 저장됐을 수 있어, 같은 내용의 내 메시지가 오면 정리한다. */
  timedOut?: boolean;
}
