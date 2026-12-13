import { create } from 'zustand';

import {
  ChatAck,
  ChatAckErrorCode,
  ChatConnectErrorData,
  ChatConnectionStatus,
  ChatMessage,
  ClientToServerEvents,
  ServerChatMessage,
} from '@/common/types/chat';
import { createChatSocket, type ChatSocket } from '@/lib/chatSocket';

const HISTORY_LIMIT = 50;
const SINCE_LIMIT = 100;
/** 놓친 메시지가 이보다 많으면(100 x N) 이어 붙이지 않고 최신부터 다시 불러온다. */
const SINCE_MAX_PAGES = 10;
const ACK_TIMEOUT_MS = 10_000;
/** 시간 초과 실패 메시지와 서버 메시지를 같은 것으로 볼 수 있는 시간 차 (클라이언트·서버 시계 오차 포함) */
const RECONCILE_WINDOW_MS = 60_000;
/** 채팅창이 닫혀 있는 동안 메시지가 이보다 많아지면 최근 TRIM_KEEP 개만 남긴다. (오래 켜둘 때 메모리 누적 방지) */
const TRIM_THRESHOLD = 300;
const TRIM_KEEP = 50;

// 소켓 인스턴스와 내 메시지 판별용 집합은 렌더링과 무관하므로 스토어 밖에 둔다.
let socket: ChatSocket | null = null;
/** 이번 접속에서 받은 모든 displayId. 자정에 새 ID 가 와도 이전 ID 를 지우지 않는다. */
const myDisplayIds = new Set<string>();
/** 전송 ack 로 확인한 내 메시지 id */
const myMessageIds = new Set<string>();

const isMine = (m: ServerChatMessage) => myMessageIds.has(m.id) || myDisplayIds.has(m.displayId);

const toChatMessage = (m: ServerChatMessage): ChatMessage => ({
  id: m.id,
  senderId: m.displayId,
  senderName: `익명 ${m.displayId}`,
  content: m.content,
  createdAt: m.createdAt,
  isMine: isMine(m),
});

/** id 로 중복을 거르고 시간순으로 정렬한다. (브로드캐스트·ack·history 가 겹쳐 올 수 있음) */
const mergeMessages = (current: ChatMessage[], incoming: ChatMessage[]) => {
  const seen = new Set(current.map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id) && seen.add(m.id));
  if (fresh.length === 0) return current;
  return [...current, ...fresh].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
};

/**
 * ack 가 늦어 실패로 표시했지만 서버엔 저장된 경우, 같은 내용의 내 메시지가 도착하면 실패 말풍선을 지운다.
 * (안 지우면 같은 내용이 두 번 보이고, 재전송 시 실제로 중복 전송된다)
 * ack 로 이미 확인된 메시지(myMessageIds)는 다른 전송의 결과이므로 짝짓지 않는다.
 */
const isEchoOf = (local: ChatMessage, server: ChatMessage) =>
  server.isMine &&
  !myMessageIds.has(server.id) &&
  server.content === local.content &&
  new Date(server.createdAt).getTime() >= new Date(local.createdAt).getTime() - RECONCILE_WINDOW_MS;

const dropTimedOutEchoes = (pending: ChatMessage[], incoming: ChatMessage[]) => {
  let next = pending;
  for (const server of incoming) {
    const index = next.findIndex((local) => local.timedOut && isEchoOf(local, server));
    if (index !== -1) next = next.filter((_, i) => i !== index);
  }
  return next;
};

class ChatAckError extends Error {
  constructor(
    message: string,
    readonly code?: ChatAckErrorCode
  ) {
    super(message);
  }
}

/** ack 실패(success: false)를 예외로 바꿔 data 만 돌려준다. 타임아웃도 예외. */
const unwrap = <T,>(res: ChatAck<T>): T => {
  if (!res.success) throw new ChatAckError(res.message, res.code);
  return res.data;
};

type ClientEvent = keyof ClientToServerEvents;
type EventPayload<E extends ClientEvent> = Parameters<ClientToServerEvents[E]>[0];
type EventAckData<E extends ClientEvent> =
  Parameters<ClientToServerEvents[E]>[1] extends (res: ChatAck<infer T>) => void ? T : never;

/** ack 를 기다려 data 만 돌려준다. 실패 ack 와 타임아웃은 예외로 던진다. */
const request = async <E extends ClientEvent>(
  s: ChatSocket,
  event: E,
  payload: EventPayload<E>
): Promise<EventAckData<E>> => {
  // socket.io 의 timeout().emitWithAck 는 제네릭 이벤트 타입을 풀지 못해, 타입 경계는 이 함수 시그니처가 맡는다.
  const emitter = s.timeout(ACK_TIMEOUT_MS) as unknown as {
    emitWithAck: (ev: E, payload: EventPayload<E>) => Promise<ChatAck<EventAckData<E>>>;
  };
  const res = await emitter.emitWithAck(event, payload);
  return unwrap(res);
};

const isAnchorNotFound = (e: unknown) => e instanceof ChatAckError && e.code === 'ANCHOR_NOT_FOUND';

const createLocalId = () =>
  `local-${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now() + Math.random()}`;

interface ChatState {
  isOpen: boolean;
  status: ChatConnectionStatus;
  /** 가장 최근에 받은 내 익명 ID (헤더 표시용) */
  myDisplayId: string | null;
  /** 접속자 수. 아직 못 받았거나 연결이 끊긴 동안은 null (마지막 값을 보여주지 않기 위함) */
  onlineCount: number | null;
  /** 서버가 확인한 메시지 (시간순) */
  messages: ChatMessage[];
  /** 아직 서버 확인 전이거나 실패한 내 메시지 */
  pending: ChatMessage[];
  unreadCount: number;
  hasNextPage: boolean;
  nextCursor: string | null;
  isLoadingHistory: boolean;
  /** 첫 history 조회가 끝났는지 */
  isHistoryReady: boolean;
  /**
   * 닫혀 있는 동안 오래된 메시지를 정리했다. 잘라낸 지점의 커서는 만들 수 없으므로,
   * 다음에 열 때 최신 페이지를 다시 받아 이전 대화 커서를 되살린다.
   */
  needsResync: boolean;
  /** 서버 error 이벤트/연결 실패 사유 */
  errorMessage: string | null;
}

interface ChatActions {
  open: () => void;
  close: () => void;
  toggle: () => void;

  connect: () => void;
  disconnect: () => void;

  loadOlder: () => Promise<void>;
  sendMessage: (content: string) => void;
  retryMessage: (id: string) => void;
  removeMessage: (id: string) => void;
}

const initialState: ChatState = {
  isOpen: false,
  status: 'connecting',
  myDisplayId: null,
  onlineCount: null,
  messages: [],
  pending: [],
  unreadCount: 0,
  hasNextPage: false,
  nextCursor: null,
  isLoadingHistory: false,
  isHistoryReady: false,
  needsResync: false,
  errorMessage: null,
};

export const useChatStore = create<ChatState & ChatActions>()((set, get) => {
  /** 최신부터 한 페이지. 첫 연결, 또는 이어 붙일 수 없을 때(reset) 사용한다. */
  const loadLatest = async (s: ChatSocket, { reset = false } = {}) => {
    set({
      isLoadingHistory: true,
      // 이어 붙일 수 없으면 목록을 비우고 처음부터. (보내는 중인 내 메시지는 유지)
      ...(reset && { messages: [], hasNextPage: false, nextCursor: null, isHistoryReady: false }),
    });
    try {
      const { data, meta } = await request(s, 'history', { limit: HISTORY_LIMIT });
      if (socket !== s) return;
      set((state) => ({
        // history 는 최신순이지만 mergeMessages 가 시간순으로 정렬한다.
        messages: mergeMessages(state.messages, data.map(toChatMessage)),
        hasNextPage: meta.hasNextPage,
        nextCursor: meta.nextCursor,
        isHistoryReady: true,
        needsResync: false,
      }));
    } catch {
      // 첫 화면 구성 실패는 치명적이지 않다. 실시간 메시지는 계속 받는다.
    } finally {
      if (socket === s) set({ isLoadingHistory: false });
    }
  };

  /** 재연결 후: 화면의 마지막 메시지 이후로 놓친 메시지를 오래된 순으로 이어 붙인다. */
  const loadSince = async (s: ChatSocket, lastMessageId: string) => {
    let afterId = lastMessageId;
    try {
      for (let page = 0; page < SINCE_MAX_PAGES; page++) {
        const { data, meta } = await request(s, 'history:since', { afterId, limit: SINCE_LIMIT });
        if (socket !== s) return;
        const incoming = data.map(toChatMessage);
        set((state) => {
          // 끊긴 동안 온 새 메시지이므로 실시간 메시지처럼 안 읽은 수에 더한다. (이미 받은 것·내 것 제외)
          const known = new Set(state.messages.map((m) => m.id));
          const unread = incoming.filter((m) => !known.has(m.id) && !m.isMine).length;
          return {
            messages: mergeMessages(state.messages, incoming),
            pending: dropTimedOutEchoes(state.pending, incoming),
            unreadCount: state.isOpen ? state.unreadCount : state.unreadCount + unread,
          };
        });
        if (!meta.hasMore || data.length === 0) return;
        afterId = data[data.length - 1].id;
      }
      // 너무 오래 끊겨 있었다. 수천 개를 이어 붙이기보다 최신부터 다시 보여준다.
      await loadLatest(s, { reset: true });
    } catch {
      if (socket !== s) return;
      // 어떤 이유로 실패하든 빠진 구간을 그대로 두지 않고 비운 뒤 최신부터 다시 불러온다.
      // - ANCHOR_NOT_FOUND: 기준 메시지가 보관 기간(7일)이 지나 정리됐거나 잘못된 id
      // - 응답 시간 초과·도중에 다시 끊김: 그사이 실시간 메시지가 뒤에 붙으면 다음 재연결 때
      //   그 메시지 이후만 채우게 되어, 놓친 구간이 영영 비게 된다.
      await loadLatest(s, { reset: true });
    }
  };

  const emitMessage = async (localId: string, content: string) => {
    const s = socket;
    if (!s) return;
    let error: string;
    let timedOut = false;
    try {
      const sent = await request(s, 'message', { content });
      if (socket !== s) return;
      myMessageIds.add(sent.id);
      // 화면 표시는 브로드캐스트가 담당하지만, ack 가 먼저 오면 잠깐 비므로 함께 병합한다(id 로 중복 제거).
      // 브로드캐스트가 먼저 와서 이미 그려졌다면 내 메시지로 표시를 고친다.
      set((state) => ({
        pending: state.pending.filter((m) => m.id !== localId),
        messages: mergeMessages(state.messages, [toChatMessage(sent)]).map((m) =>
          m.id === sent.id && !m.isMine ? { ...m, isMine: true } : m
        ),
      }));
      return;
    } catch (e) {
      // ChatAckError 는 서버가 거절한 것(저장 안 됨), 그 외는 응답 시간 초과(저장됐을 수 있음).
      timedOut = !(e instanceof ChatAckError);
      error = e instanceof ChatAckError ? e.message : '응답이 없어 전송하지 못했습니다.';
    }
    if (socket !== s) return;
    set((state) => {
      const local = state.pending.find((m) => m.id === localId);
      if (!local) return state;
      // 시간 초과됐지만 브로드캐스트는 이미 도착했다 → 실패가 아니므로 그냥 정리한다.
      if (timedOut && state.messages.some((m) => isEchoOf(local, m))) {
        return { pending: state.pending.filter((m) => m.id !== localId) };
      }
      return {
        pending: state.pending.map((m) => (m.id === localId ? { ...m, status: 'failed', error, timedOut } : m)),
      };
    });
  };

  return {
    ...initialState,

    open: () => {
      set({ isOpen: true, unreadCount: 0 });
      // 닫혀 있는 동안 정리했다면 최신 페이지를 받아 위로 스크롤할 커서를 되살린다.
      // 남겨 둔 최근 메시지는 그대로 보여 주고 뒤에서 합치므로 로딩 화면은 뜨지 않는다.
      if (get().needsResync && socket?.connected) void loadLatest(socket);
    },
    close: () => set({ isOpen: false }),
    toggle: () => (get().isOpen ? get().close() : get().open()),

    connect: () => {
      if (socket) return;
      const s = createChatSocket();
      socket = s;
      set({ status: 'connecting', errorMessage: null });

      // 메시지 동기화는 connect 에서 한다. (session 은 자정에도 다시 오므로 동기화 트리거로 쓰면 안 됨)
      s.on('connect', () => {
        set({ status: 'connected', errorMessage: null });
        const { messages, isHistoryReady } = get();
        const lastMessageId = messages[messages.length - 1]?.id;
        void (isHistoryReady && lastMessageId ? loadSince(s, lastMessageId) : loadLatest(s));
        // 끊겨 있는 동안 채팅창을 열었다면 정리 후 커서 복구를 여기서 마저 한다.
        if (get().isOpen && get().needsResync) void loadLatest(s);
      });

      s.on('session', ({ displayId }) => {
        myDisplayIds.add(displayId);
        set({ myDisplayId: displayId });
      });

      s.on('message', (m) => {
        const message = toChatMessage(m);
        set((state) => {
          const messages = mergeMessages(state.messages, [message]);
          const isNew = messages !== state.messages;
          return {
            messages,
            pending: isNew && message.isMine ? dropTimedOutEchoes(state.pending, [message]) : state.pending,
            unreadCount: isNew && !message.isMine && !state.isOpen ? state.unreadCount + 1 : state.unreadCount,
          };
        });
      });

      s.on('presence', ({ count }) => set({ onlineCount: count }));

      s.on('error', ({ message, code }) => {
        // 곧 서버가 끊는다. disconnect 를 기다리지 않고 바로 재로그인 안내로 전환한다.
        set(code === 'TOKEN_EXPIRED' ? { status: 'unauthorized', onlineCount: null, errorMessage: message } : { errorMessage: message });
      });

      s.on('disconnect', (reason) => {
        if (reason === 'io client disconnect') return;
        // 서버가 끊은 경우(토큰 만료 등)는 socket.io 가 자동 재연결하지 않는다 → 재로그인 필요.
        set({ status: reason === 'io server disconnect' ? 'unauthorized' : 'connecting', onlineCount: null });
      });

      s.on('connect_error', (err) => {
        // 인증 실패(토큰 없음/잘못됨/만료/배포 전 토큰)는 connect 없이 여기로 오고, 자동 재시도도 없다.
        const { code } = ((err as Error & { data?: ChatConnectErrorData }).data ?? {});
        if (code === 'UNAUTHORIZED' || !s.active) {
          set({ status: 'unauthorized', onlineCount: null, errorMessage: err.message });
          return;
        }
        // 그 외(서버 다운 등)는 socket.io 가 자동으로 재시도한다.
        set({ status: 'connecting', onlineCount: null });
      });

      s.connect();
    },

    disconnect: () => {
      socket?.removeAllListeners();
      socket?.disconnect();
      socket = null;
      myDisplayIds.clear();
      myMessageIds.clear();
      // 다른 계정으로 다시 로그인할 수 있으므로 대화 내용까지 비운다.
      set(initialState);
    },

    loadOlder: async () => {
      const s = socket;
      const { hasNextPage, nextCursor, isLoadingHistory } = get();
      if (!s?.connected || !hasNextPage || !nextCursor || isLoadingHistory) return;

      set({ isLoadingHistory: true });
      try {
        const { data, meta } = await request(s, 'history', { cursor: nextCursor, limit: HISTORY_LIMIT });
        if (socket !== s) return;
        // 기다리는 동안 목록이 정리됐거나(채팅창 닫힘) 처음부터 다시 불러왔다면 커서가 바뀌어 있다.
        // 이 응답을 붙이면 최근 메시지와 이어지지 않는 오래된 페이지가 끼어들므로 버린다.
        if (get().nextCursor !== nextCursor) {
          set({ isLoadingHistory: false });
          return;
        }
        set((state) => ({
          messages: mergeMessages(state.messages, data.map(toChatMessage)),
          hasNextPage: meta.hasNextPage,
          nextCursor: meta.nextCursor,
        }));
      } catch (e) {
        if (socket !== s) return;
        set({ isLoadingHistory: false });
        // 커서 기준 메시지가 보관 기간(7일)이 지나 정리됐다 → 목록을 비우고 최신부터 다시.
        if (isAnchorNotFound(e)) await loadLatest(s, { reset: true });
        // 그 외 실패는 다음 스크롤 때 다시 시도된다.
        return;
      }
      if (socket === s) set({ isLoadingHistory: false });
    },

    sendMessage: (content) => {
      const message: ChatMessage = {
        id: createLocalId(),
        senderId: get().myDisplayId ?? '',
        senderName: '나',
        content,
        createdAt: new Date().toISOString(),
        isMine: true,
        status: 'sending',
      };
      set((state) => ({ pending: [...state.pending, message] }));
      void emitMessage(message.id, content);
    },

    retryMessage: (id) => {
      const target = get().pending.find((m) => m.id === id);
      if (!target) return;
      set((state) => ({
        pending: [
          ...state.pending.filter((m) => m.id !== id),
          { ...target, status: 'sending', error: undefined, timedOut: false, createdAt: new Date().toISOString() },
        ],
      }));
      void emitMessage(id, target.content);
    },

    removeMessage: (id) => set((state) => ({ pending: state.pending.filter((m) => m.id !== id) })),
  };
});

// 메시지가 늘어나는 경로(실시간 수신, 재연결 후 채우기, 이전 대화, 전송 ack, 채팅창 닫기)가 여러 곳이라
// 상태가 바뀔 때마다 한 곳에서 검사한다. 열려 있을 때는 보고 있는 대화가 사라지지 않도록 건드리지 않는다.
useChatStore.subscribe((state) => {
  if (state.isOpen || state.messages.length <= TRIM_THRESHOLD) return;
  useChatStore.setState({
    messages: state.messages.slice(-TRIM_KEEP),
    // 더 이전 대화는 있지만 커서가 없다 → 열 때까지 불러오기를 막고(nextCursor null), 7일 보관 안내도 띄우지 않는다.
    hasNextPage: true,
    nextCursor: null,
    needsResync: true,
  });
});
