import { io, Socket } from 'socket.io-client';
import { ServerToClientEvents, ClientToServerEvents } from './socket.types';
import { API_BASE_URL } from '../../constants/api.constants';
import { SOCKET_EVENTS } from './socket.events';
import { useChatStore } from '../chat/chat.store';
import { useCallStore } from '../call/call.store';
import {
  applyCallQueuePosition,
  applyCallQueueUpdate,
  isCallRequestPending,
  isCallSessionActive,
  resetCallReadyFlag,
} from '../call/call.queue';

export interface SocketServiceState {
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
  connected: boolean;
}

export interface EmitOptions {
  event: string;
  data: any;
}

interface RawQueueData {
  position?: number;
  waitTime?: number;
  estimatedWaitTime?: number;
  astrologerId?: string;
  astrologerName?: string;
  roomId?: string;
  room_id?: string;
  roomid?: string;
  message?: string;
  type?: string;
  data?: {type?: string};
}

interface RawChatAcceptedData {
  roomId?: string;
  roomid?: string;
  room_id?: string;
  astrologerId?: string;
  astrologerName?: string;
}

interface RawMessageData {
  msg_id?: string;
  id?: string;
  messageId?: string;
  message?: string;
  room_id?: string;
  roomId?: string;
  sender?: 'user' | 'astrologer';
  sender_id?: string;
  time?: string;
  timestamp?: number;
}

const SOCKET_URL = `${API_BASE_URL.DEVELOPMENT}dhwani-astro`;

const normalizeRoomId = (data: any): string | null => {
  const roomId = data?.roomId || data?.roomid || data?.room_id;
  if (
    !roomId ||
    roomId === 'undefined' ||
    roomId === null ||
    roomId === 'null'
  ) {
    return null;
  }
  return String(roomId);
};

class SocketService {
  private socket: Socket<ServerToClientEvents, ClientToServerEvents> | null =
    null;
  private connected: boolean = false;
  private connectCallback:
    | ((socket: Socket<ServerToClientEvents, ClientToServerEvents>) => void)
    | null = null;
  private connecting: boolean = false;
  private listenersRegistered: boolean = false;
  private chatAcceptedHandled: boolean = false;

  setSocket(socket: Socket<ServerToClientEvents, ClientToServerEvents>) {
    this.socket = socket;
    console.log('[SocketService] Socket instance set');
  }

  setConnected(status: boolean) {
    this.connected = status;
    console.log('[SocketService] Connection status:', status);
  }

  private handleChatAccepted = (
    data: RawChatAcceptedData,
    _isAlias: boolean = false,
  ) => {
    if (!data) {
      console.warn('[SocketService] Empty data in chatAccepted');
      return;
    }

    // Atomic session guard FIRST — prevents race when multiple listeners
    // (or near-simultaneous events) both observe queued/waiting.
    if (this.chatAcceptedHandled) {
      console.log(
        '[SocketService] Chat already accepted for this session, ignoring duplicate',
      );
      return;
    }

    const incomingRoomId = normalizeRoomId(data);
    if (!incomingRoomId) {
      console.warn(
        '[SocketService] Invalid roomId in chatAccepted, ignoring',
        data,
      );
      return;
    }

    const storeState = useChatStore.getState();
    const currentRoomId = storeState.roomId
      ? String(storeState.roomId)
      : null;

    // Reject if chat is already in a terminal/active state
    const terminalOrActiveStates: Set<string> = new Set([
      'active',
      'completed',
      'rejected',
      'cancelled',
    ]);
    if (terminalOrActiveStates.has(storeState.chatStatus)) {
      console.warn(
        '[SocketService] Chat is not in a queued/waiting state, ignoring duplicate acceptance',
        {
          incoming: incomingRoomId,
          current: currentRoomId,
          status: storeState.chatStatus,
        },
      );
      return;
    }

    const isQueuedOrWaiting =
      storeState.chatStatus === 'waiting' ||
      storeState.chatStatus === 'queued';
    if (!isQueuedOrWaiting) {
      console.warn(
        '[SocketService] Chat acceptance ignored - status is not queued/waiting',
        {
          incoming: incomingRoomId,
          current: currentRoomId,
          status: storeState.chatStatus,
        },
      );
      return;
    }

    // Pending intake roomId is authoritative. Never accept a different request.
    if (!currentRoomId) {
      console.warn(
        '[SocketService] Chat acceptance ignored - no pending roomId',
        {incoming: incomingRoomId},
      );
      return;
    }
    if (incomingRoomId !== currentRoomId) {
      console.warn(
        '[SocketService] Chat acceptance ignored - roomId mismatch (stale/other request)',
        {
          incoming: incomingRoomId,
          current: currentRoomId,
          status: storeState.chatStatus,
        },
      );
      return;
    }

    const queuePosition = storeState.queueData?.position;
    if (queuePosition !== undefined && queuePosition > 0) {
      console.warn(
        '[SocketService] Chat acceptance ignored - user is still in queue',
        {
          incoming: incomingRoomId,
          current: currentRoomId,
          position: queuePosition,
        },
      );
      return;
    }

    // Claim acceptance before any store writes (sync mutex).
    this.chatAcceptedHandled = true;

    console.log('[SocketService] Chat Accepted:', {
      incoming: incomingRoomId,
      current: currentRoomId,
    });

    // Fully stop and clear all queue state before transitioning to active
    storeState.stopTimer();
    storeState.clearQueue();
    storeState.setIsChatTimerStarted(true);

    storeState.setChatStatus('active');
    storeState.setShouldNavigateToChat(true);
    storeState.setChatRoom({
      roomId: currentRoomId,
      astrologerId: data?.astrologerId || '',
      astrologerName: data?.astrologerName || '',
      userId: '',
      status: 'active',
      maximumTime: 0,
    });

    try {
      // Lazy import avoids circular deps with analytics → other services
      const AnalyticsService =
        require('../analytics/AnalyticsService').default;
      AnalyticsService.logChatStarted(data?.astrologerId || '', currentRoomId);
    } catch {
      // Non-fatal
    }

    try {
      const {logMetaConsultationStarted} = require('../meta/MetaAppEvents');
      logMetaConsultationStarted(
        'chat',
        data?.astrologerId || '',
        currentRoomId,
      );
    } catch {
      // Non-fatal
    }

    console.log(
      '[SocketService] Chat accepted, set shouldNavigateToChat=true, roomId:',
      currentRoomId,
    );
  };

  private registerGlobalListeners(
    socket: Socket<ServerToClientEvents, ClientToServerEvents>,
  ) {
    if (this.listenersRegistered) {
      console.log('[SocketService] Listeners already registered, skipping');
      return;
    }

    console.log('[SocketService] Registering global listeners...');

    const eventsToOff = [
      SOCKET_EVENTS.QUEUE_POSITION,
      SOCKET_EVENTS.QUEUE_UPDATE,
      SOCKET_EVENTS.CHAT_ACCEPTED,
      SOCKET_EVENTS.CHAT_REJECTED,
      SOCKET_EVENTS.RECEIVE_MESSAGE,
      SOCKET_EVENTS.TYPING_STATUS,
      SOCKET_EVENTS.LEAVE_CHAT_EVENT,
      SOCKET_EVENTS.CHAT_COMPLETED_EVENT,
      SOCKET_EVENTS.USER_DISCONNECTED,
      SOCKET_EVENTS.ERROR,
    ];
    eventsToOff.forEach(event => socket.off(event));
    // CHAT_ACCEPTED already === 'chatAcceptedByAstrologer'; no second off needed.

    const store = useChatStore.getState();

    const terminalOrActiveStates: Set<string> = new Set([
      'active',
      'completed',
      'rejected',
      'cancelled',
    ]);

    const isChatRequestPending = () => {
      const status = useChatStore.getState().chatStatus;
      return status === 'waiting' || status === 'queued';
    };

    /**
     * Route shared QUEUE_* events to call OR chat independently.
     * Prefer explicit payload type, then pending call/chat request state.
     * Never write call queue into chatStore or vice versa.
     */
    const resolveQueueTarget = (
      data: RawQueueData,
    ): 'call' | 'chat' | null => {
      const payloadType = String(
        data?.type ?? data?.data?.type ?? '',
      ).toLowerCase();
      if (payloadType === 'call') {
        return 'call';
      }
      if (payloadType === 'chat') {
        return 'chat';
      }

      const incomingRoom = normalizeRoomId(data);
      const callPending = isCallRequestPending();
      const chatPending = isChatRequestPending();
      const callRoomId = useCallStore.getState().roomId;
      const chatRoomId = useChatStore.getState().roomId;

      if (incomingRoom && callPending && callRoomId && incomingRoom === String(callRoomId)) {
        return 'call';
      }
      if (incomingRoom && chatPending && chatRoomId && incomingRoom === String(chatRoomId)) {
        return 'chat';
      }

      const userPayload = useChatStore.getState().userPayload as
        | {consultationType?: string}
        | null;
      if (userPayload?.consultationType === 'call' && callPending) {
        return 'call';
      }
      if (userPayload?.consultationType !== 'call' && chatPending) {
        return 'chat';
      }
      if (callPending && !chatPending) {
        return 'call';
      }
      if (chatPending && !callPending) {
        return 'chat';
      }
      return null;
    };

    (socket as any).on(SOCKET_EVENTS.QUEUE_POSITION, (data: RawQueueData) => {
      if (!data) {
        console.warn('[SocketService] Empty queue_position data');
        return;
      }
console.log('[SocketService] queue_position event received:', data);
      const target = resolveQueueTarget(data);

      if (target === 'call') {
        if (isCallSessionActive()) {
          return;
        }
        applyCallQueuePosition(data);
        return;
      }

      if (target !== 'chat') {
        return;
      }

      const storeState = useChatStore.getState();
      if (terminalOrActiveStates.has(storeState.chatStatus)) {
        return;
      }

      let waitTime = Number(data?.waitTime ?? data?.estimatedWaitTime ?? 0);

      if (waitTime < 0) {
        console.warn(
          '[SocketService] Invalid waitTime (negative), ignoring queue position',
        );
        return;
      }

      const position = data?.position ?? 0;

      storeState.setQueueData({
        position,
        waitTime,
        estimatedWaitTime: waitTime,
        astrologerId: data?.astrologerId ?? '',
        astrologerName: data?.astrologerName ?? '',
        roomId: normalizeRoomId(data),
        message: data?.message ?? '',
        type: data?.type ?? 'chat',
      });
      storeState.setChatStatus('queued');
      if (waitTime > 0) {
        storeState.startTimer(waitTime);
      } else if (position === 0 && waitTime === 0) {
        storeState.stopTimer();
        storeState.clearQueue();
        storeState.startInitialQueueTimer(
          storeState.roomId ?? normalizeRoomId(data),
        );
      }
    });

    (socket as any).on(SOCKET_EVENTS.QUEUE_UPDATE, (data: RawQueueData) => {
      if (!data) {
        return;
      }

      const target = resolveQueueTarget(data);

      if (target === 'call') {
        if (isCallSessionActive()) {
          return;
        }
        applyCallQueueUpdate(data);
        return;
      }

      if (target !== 'chat') {
        return;
      }

      const storeState = useChatStore.getState();
      if (terminalOrActiveStates.has(storeState.chatStatus)) {
        return;
      }

      const position = data?.position ?? 0;
      const waitTime = Number(data?.waitTime ?? data?.estimatedWaitTime ?? 0);

      storeState.updateQueueData({
        position,
        waitTime,
        estimatedWaitTime: waitTime,
        astrologerId: data?.astrologerId,
        astrologerName: data?.astrologerName,
        roomId: normalizeRoomId(data),
        type: data?.data?.type ?? data?.type ?? 'chat',
      });

      // Chat queue resolved — keep waiting for CHAT_ACCEPTED (unchanged).
      if (position === 0 && waitTime <= 0) {
        storeState.stopTimer();
        storeState.clearQueue();
        storeState.setChatStatus('queued');
      }
    });

    // SOCKET_EVENTS.CHAT_ACCEPTED === 'chatAcceptedByAstrologer'.
    // Register exactly once — a second .on for the same name double-fires
    // handleChatAccepted and produces false "duplicate acceptance" warnings.
    (socket as any).on(
      SOCKET_EVENTS.CHAT_ACCEPTED,
      (data: RawChatAcceptedData) => {
        this.handleChatAccepted(data, false);
      },
    );

    (socket as any).on(
      SOCKET_EVENTS.CHAT_REJECTED,
      (data: {
        roomId?: string;
        roomid?: string;
        room_id?: string;
        reason?: string;
      }) => {
        const roomId = normalizeRoomId(data);
        const currentRoomId = useChatStore.getState().roomId;

        if (roomId && roomId === currentRoomId) {
          // console.log('[ChatSocket] Chat rejected:>>>>', data.roomId,roomId);
          store.setChatStatus('rejected');
          store.setError(data?.reason || 'Chat request was rejected');
          try {
            const AnalyticsService =
              require('../analytics/AnalyticsService').default;
            AnalyticsService.logConsultationRejected(
              'chat',
              data?.reason || 'Chat request was rejected',
            );
          } catch {
            // Non-fatal
          }
        }
      },
    );

    (socket as any).on(
      SOCKET_EVENTS.RECEIVE_MESSAGE,
      (data: RawMessageData) => {
        if (!data) {
          return;
        }

        const roomId = normalizeRoomId(data);
        const currentRoomId = useChatStore.getState().roomId;

        if (!roomId || roomId !== currentRoomId) {
          return;
        }

        const messageId =
          data?.msg_id || data?.id || data?.messageId || `msg_${Date.now()}`;
        let messageText = data?.message;
        if (typeof messageText === 'object' && messageText !== null) {
          messageText = (messageText as any).message;
        }

        if (!messageText || typeof messageText !== 'string') {
          return;
        }

        console.log('[SocketService] receive_message:', {
          id: messageId,
          text: messageText?.substring(0, 50),
          sender: data?.sender,
        });

        store.addMessage({
          id: messageId,
          roomId,
          senderId: data?.sender_id || '',
          senderType: data?.sender === 'user' ? 'user' : 'astrologer',
          message: messageText,
          timestamp: data?.time ? new Date(data.time).getTime() : Date.now(),
          status: 'delivered',
        });
      },
    );

    (socket as any).on(
      SOCKET_EVENTS.TYPING_STATUS,
      (data: {
        roomId?: string;
        roomid?: string;
        room_id?: string;
        isTyping?: boolean;
        senderType?: 'user' | 'astrologer';
      }) => {
        const roomId = normalizeRoomId(data);
        const currentRoomId = useChatStore.getState().roomId;

        if (roomId && roomId === currentRoomId) {
          store.setTypingStatus({
            isTyping: data?.isTyping ?? false,
            senderType: data?.senderType || 'astrologer',
          });
        }
      },
    );

    (socket as any).on(
      SOCKET_EVENTS.LEAVE_CHAT_EVENT,
      (data: {
        roomId?: string;
        roomid?: string;
        room_id?: string;
        reason?: string;
      }) => {
        const storeState = useChatStore.getState();
        const incomingRoomId = normalizeRoomId(data);
        const currentRoomId = storeState.roomId
          ? String(storeState.roomId)
          : null;

        // Match ChatScreen chatCompleted: allow missing roomId while chat is active.
        if (
          incomingRoomId &&
          currentRoomId &&
          incomingRoomId !== currentRoomId
        ) {
          return;
        }
        if (
          storeState.chatStatus !== 'active' &&
          storeState.chatStatus !== 'queued' &&
          storeState.chatStatus !== 'waiting'
        ) {
          return;
        }

        console.log('[SocketService] leave_chat:', data);
        storeState.setChatStatus('completed');
        storeState.setError(data?.reason || 'Chat ended by astrologer');
      },
    );

    (socket as any).on(
      SOCKET_EVENTS.CHAT_COMPLETED_EVENT,
      (data: {
        roomId?: string;
        roomid?: string;
        room_id?: string;
        ratingNeeded?: boolean;
      }) => {
        const storeState = useChatStore.getState();
        const incomingRoomId = normalizeRoomId(data);
        const currentRoomId = storeState.roomId
          ? String(storeState.roomId)
          : null;

        if (
          incomingRoomId &&
          currentRoomId &&
          incomingRoomId !== currentRoomId
        ) {
          return;
        }
        if (
          storeState.chatStatus !== 'active' &&
          storeState.chatStatus !== 'queued' &&
          storeState.chatStatus !== 'waiting' &&
          storeState.chatStatus !== 'completed'
        ) {
          return;
        }

        console.log('[SocketService] chatCompleted:', data);
        storeState.setChatStatus('completed');
      },
    );

    (socket as any).on(
      SOCKET_EVENTS.USER_DISCONNECTED,
      (data: {
        roomId?: string;
        roomid?: string;
        room_id?: string;
        userType?: 'user' | 'astrologer';
      }) => {
        const roomId = normalizeRoomId(data);
        const currentRoomId = useChatStore.getState().roomId;

        if (roomId && roomId === currentRoomId) {
          console.log('[SocketService] user_disconnected:', data);
          store.setError(
            `${data?.userType === 'astrologer' ? 'Astrologer' : 'User'
            } disconnected`,
          );
        }
      },
    );

    (socket as any).on(
      SOCKET_EVENTS.ERROR,
      (data: { message?: string; code?: string }) => {
        console.log('[SocketService] Error event:', data);
        store.setError(data?.message || 'An error occurred');
      },
    );

    // Silence the noise
    (socket as any).off('chat_started_astrologer');
    (socket as any).off('user_conformation_chat');

    // Global event logger
    // socket.onAny((event, data) => {
    //   console.log('[ALL SOCKET EVENTS]', event, data);
    // });

    this.listenersRegistered = true;
    console.log('[SocketService] Global listeners registered');
  }

  connectAndWait(): Promise<
    Socket<ServerToClientEvents, ClientToServerEvents>
  > {
    return new Promise((resolve, reject) => {
      if (this.socket && this.socket.connected) {
        console.log('[SocketService] Already connected, registering listeners');
        this.registerGlobalListeners(this.socket);
        return resolve(this.socket);
      }

      if (this.connecting) {
        console.log('[SocketService] Already connecting, waiting...');
        const checkConnection = setInterval(() => {
          if (this.socket?.connected) {
            clearInterval(checkConnection);
            this.registerGlobalListeners(this.socket);
            resolve(this.socket);
          }
        }, 100);
        return;
      }

      this.connecting = true;
      this.listenersRegistered = false;
      this.chatAcceptedHandled = false;
      resetCallReadyFlag();
      console.log('[SocketService] Creating new socket connection...');

      const socket = io(SOCKET_URL, {
        path: '/user-socket-service-v2/socket.io',
        transports: ['websocket'],
        withCredentials: true,
      });

      this.socket = socket;

      socket.on('connect', () => {
        console.log('[SocketService] Connected:', socket.id);
        this.connected = true;
        this.connecting = false;
        this.registerGlobalListeners(socket);
        useChatStore.getState().flushPendingChatCompletion();
        if (this.connectCallback) {
          this.connectCallback(socket);
        }
        resolve(socket);
      });

      socket.on('connect_error', (err: Error) => {
        console.log('[SocketService] Connection error:', err.message);
        this.connecting = false;
        reject(err);
      });

      socket.on('disconnect', (reason: string) => {
        console.log('[SocketService] Disconnected:', reason);
        this.connected = false;
        this.listenersRegistered = false;
        this.chatAcceptedHandled = false;
        resetCallReadyFlag();
      });
    });
  }

  setConnectCallback(
    callback: (
      socket: Socket<ServerToClientEvents, ClientToServerEvents>,
    ) => void,
  ) {
    this.connectCallback = callback;
  }

  onConnect(
    callback: (
      socket: Socket<ServerToClientEvents, ClientToServerEvents>,
    ) => void,
  ) {
    this.connectCallback = callback;
  }

  emit(event: string, data: any): boolean {
    if (!data) {
      console.log(
        '[SocketService] emit called with null/undefined data:',
        event,
      );
      return false;
    }

    if (typeof data === 'object') {
      const dataStr = JSON.stringify(data);
      if (dataStr.includes('undefined')) {
        console.log('[SocketService] EMIT BLOCKED - data contains undefined:', {
          event,
          data,
        });
        return false;
      }
    }

    if (!this.socket) {
      console.log('[SocketService] ERROR: Socket not initialized');
      return false;
    }

    if (!this.socket.connected) {
      console.log('[SocketService] ERROR: Socket not connected');
      return false;
    }

    (this.socket as any).emit(event, data);
    return true;
  }

  isConnected(): boolean {
    return this.connected && this.socket?.connected === true;
  }

  getSocket(): Socket<ServerToClientEvents, ClientToServerEvents> | null {
    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
      this.connecting = false;
      this.listenersRegistered = false;
      this.chatAcceptedHandled = false;
      resetCallReadyFlag();
      console.log('[SocketService] Disconnected and reset');
    }
  }

  resetChatAcceptedFlag() {
    this.chatAcceptedHandled = false;
  }
}

export const socketService = new SocketService();
export const resetChatAcceptedFlag = () =>
  socketService.resetChatAcceptedFlag();
