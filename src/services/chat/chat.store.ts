import {create} from 'zustand';
import {ChatMessage, QueueData, ChatRoom} from '../socket/socket.types';
import type {ChatRequestData} from '../../components/Modal/ChatRequestModal';
import type {
  ChatRequestPayload,
  CallRequestPayload,
} from '../socket/socket.types';
import { socketService } from '../socket/socket.service';
import { SOCKET_EVENTS } from '../socket/socket.events';
import type {ActiveSession} from '../api/activeSession/active-session.types';
import type {ChatRoomMessage} from '../api/chatMessage/chat-messages.types';
import type {ChatMessage as LiveChatMessage} from '../../screens/main/chat/types';
import {
  logRecovery,
  TIMER_SYNC_TOLERANCE_MS,
} from '../session/recovery.utils';

// Ends the chat when the countdown expires while ChatScreen is unmounted.
let backgroundExpiryHandler: (() => void) | null = null;
let mountedChatScreens = 0;

export const setChatExpiryHandler = (handler: (() => void) | null) => {
  backgroundExpiryHandler = handler;
};

export const setChatScreenMounted = (mounted: boolean) => {
  mountedChatScreens = Math.max(0, mountedChatScreens + (mounted ? 1 : -1));
};

export const isChatScreenMounted = () => mountedChatScreens > 0;

const INITIAL_QUEUE_WAIT_SECONDS = 60;

const getRemainingChatSeconds = (endsAt: number | null): number => {
  if (!endsAt) {
    return 0;
  }
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
};

// Minimal astrologer info for chat flow
export interface AstrologerInfo {
  id: string;
  name: string;
  displayName: string;

  image?: string;
  rating: number;
  experience: string;
  skills: string[];
  isAvailableForChat: boolean;
}

export type ChatStatus =
  | 'idle'
  | 'waiting'
  | 'queued'
  | 'active'
  | 'rejected'
  | 'completed'
  | 'cancelled';

interface ChatState {
  // Recharge state — typed with index signature to avoid inference errors from `any`
  [k: string]: any;
  roomId: string | null;
  activeSession: ActiveSession | null;
  chatTimerSessionId: string | null;
  // Conversation kept across ChatScreen remounts.
  liveMessages: LiveChatMessage[];
  liveMessagesRoomId: string | null;
  bufferedMessages: ChatRoomMessage[];
  messages: ChatMessage[];
  queueData: QueueData | null;
  typingStatus: {isTyping: boolean; senderType: 'user' | 'astrologer'} | null;
  chatStatus: ChatStatus;
  timer: number;
  timeLeft: number;
  timerInterval: NodeJS.Timeout | null;
  isConnected: boolean;
  chatRoom: ChatRoom | null;
  error: string | null;
  shouldNavigateToChat: boolean;
  shouldNavigateToCall: boolean;
  userData: ChatRequestData | null;
  userPayload: ChatRequestPayload | CallRequestPayload | null;
  selectedAstrologer: AstrologerInfo | null;
  chatDuration: number;
  chatTimerRef: NodeJS.Timeout | null;
  chatTimerEndsAt: number | null;
  isChatTimerStarted: boolean;
  hasSeededChatCountdown: boolean;
  hasHandledTimerExpiration: boolean;
  hasCompletedChat: boolean;
  pendingAutoDisconnect: boolean;
  pendingChatCompleted: boolean;
  queueTimeLeft: number;
  queueTimerRef: NodeJS.Timeout | null;
  pendingCallRequest: {
    callId: string;
    callPayload: any;
  } | null;
  pendingCallCancelled: boolean;

  setRoomId: (roomId: string | null) => void;
  setLiveMessages: (roomId: string, messages: LiveChatMessage[]) => void;
  bufferLiveMessage: (roomId: string, data: any) => void;
  takeBufferedMessages: () => ChatRoomMessage[];
  syncChatTimer: (sessionId: string, endsAt: number) => void;
  setMessages: (messages: ChatMessage[]) => void;
  addMessage: (message: ChatMessage) => void;
  updateMessageStatus: (
    messageId: string,
    status: ChatMessage['status'],
  ) => void;
  setQueueData: (queueData: QueueData | null) => void;
  updateQueueData: (data: Partial<QueueData>) => void;
  clearQueue: () => void;
  setTypingStatus: (
    status: {isTyping: boolean; senderType: 'user' | 'astrologer'} | null,
  ) => void;
  setChatStatus: (status: ChatStatus) => void;
  setTimer: (time: number) => void;
  decrementTimer: () => void;
  startTimer: (seconds: number) => void;
  startInitialQueueTimer: (roomId?: string | null) => void;
  stopTimer: () => void;
  setQueueTimeLeft: (time: number) => void;
  setQueueTimerRef: (ref: NodeJS.Timeout | null) => void;
  setIsConnected: (connected: boolean) => void;
  setChatRoom: (room: ChatRoom | null) => void;
  setError: (error: string | null) => void;
  setShouldNavigateToChat: (shouldNavigate: boolean) => void;
  setShouldNavigateToCall: (shouldNavigate: boolean) => void;
  setUserData: (userData: ChatRequestData | null) => void;
  setUserPayload: (
    payload: ChatRequestPayload | CallRequestPayload | null,
  ) => void;
  setSelectedAstrologer: (astrologer: AstrologerInfo | null) => void;
  setChatDuration: (duration: number) => void;
  setTimeLeft: (time: number) => void;
  startChatTimer: () => void;
  stopChatTimer: () => void;
  syncChatTimerFromWallClock: () => void;
  setIsChatTimerStarted: (value: boolean) => void;
  setHasSeededChatCountdown: (value: boolean) => void;
  markTimerExpirationHandled: () => boolean;
  beginChatCompletion: () => boolean;
  setPendingAutoDisconnect: (value: boolean) => void;
  setPendingChatCompleted: (value: boolean) => void;
  flushPendingChatCompletion: () => void;
  setPendingCallRequest: (callRequest: ChatState['pendingCallRequest']) => void;
  cancelPendingCallQueue: () => void;
  reset: () => void;
}

const initialState = {
  roomId: null,
  activeSession: null,
  chatTimerSessionId: null,
  liveMessages: [],
  liveMessagesRoomId: null,
  bufferedMessages: [],
  messages: [],
  queueData: null,
  typingStatus: null,
  chatStatus: 'idle' as ChatStatus,
  timer: 0,
  timeLeft: 0,
  timerInterval: null,
  isConnected: false,
  chatRoom: null,
  error: null,
  shouldNavigateToChat: false,
  shouldNavigateToCall: false,
  userData: null,
  userPayload: null,
  selectedAstrologer: null,
  chatDuration: 0,
  chatTimerRef: null,
  chatTimerEndsAt: null,
  isChatTimerStarted: false,
  hasSeededChatCountdown: false,
  hasHandledTimerExpiration: false,
  hasCompletedChat: false,
  pendingAutoDisconnect: false,
  pendingChatCompleted: false,
  queueTimeLeft: 0,
  queueTimerRef: null,
  pendingCallRequest: null,
  pendingCallCancelled: false,
};

export const useChatStore = create<ChatState>((set, get) => ({
  ...initialState,

  setRoomId: roomId => set({roomId}),

  setLiveMessages: (roomId, liveMessages) =>
    set({liveMessagesRoomId: roomId, liveMessages}),

  bufferLiveMessage: (roomId, data) => {
    if (isChatScreenMounted() || get().chatStatus !== 'active') {
      return;
    }
    const id = data?.msg_id || data?.id || data?.messageId;
    if (!id) {
      return;
    }
    const state = get();
    const sameRoom = state.liveMessagesRoomId === roomId;
    const buffered = sameRoom ? state.bufferedMessages : [];
    if (buffered.some(msg => msg.msg_id === String(id))) {
      return;
    }
    set({
      liveMessagesRoomId: roomId,
      liveMessages: sameRoom ? state.liveMessages : [],
      bufferedMessages: [
        ...buffered,
        {
          msg_id: String(id),
          sender: data.sender,
          message:
            typeof data.message === 'object'
              ? data.message?.message
              : data.message,
          image: data.image || null,
          replyTo: data.replyTo || null,
          time: data.time || data.timestamp || null,
        },
      ],
    });
  },

  takeBufferedMessages: () => {
    const {bufferedMessages} = get();
    if (bufferedMessages.length) {
      set({bufferedMessages: []});
    }
    return bufferedMessages;
  },

  syncChatTimer: (sessionId, endsAt) => {
    const state = get();
    const isSameTimer =
      state.chatTimerSessionId === sessionId && !!state.chatTimerEndsAt;
    const keepCurrent =
      isSameTimer &&
      Math.abs((state.chatTimerEndsAt as number) - endsAt) <=
        TIMER_SYNC_TOLERANCE_MS;
    const nextEndsAt = keepCurrent ? (state.chatTimerEndsAt as number) : endsAt;
    const timeLeft = getRemainingChatSeconds(nextEndsAt);

    set({
      chatTimerSessionId: sessionId,
      chatTimerEndsAt: nextEndsAt,
      timeLeft,
      hasSeededChatCountdown: true,
      isChatTimerStarted: true,
    });
    logRecovery('TIMER_RECOVERY', isSameTimer ? 'SYNCED' : 'INITIALIZED', {
      type: 'CHAT',
      sessionId,
      remainingSeconds: timeLeft,
    });
    if (timeLeft > 0) {
      get().startChatTimer();
    }
  },

  setMessages: messages => set({messages}),

  addMessage: message =>
    set(state => ({
      messages: [...state.messages, message],
    })),

  updateMessageStatus: (messageId, status) =>
    set(state => ({
      messages: state.messages.map(msg =>
        msg.id === messageId ? {...msg, status} : msg,
      ),
    })),

  setQueueData: queueData => set({queueData}),

  updateQueueData: data =>
    set(state => ({
      queueData: state.queueData ? {...state.queueData, ...data} : null,
    })),

  clearQueue: () => set({queueData: null}),

  setTypingStatus: typingStatus => set({typingStatus}),

  setChatStatus: chatStatus => {
    if (chatStatus === 'waiting' || chatStatus === 'idle') {
      get().stopChatTimer();
      socketService.clearRoomMembership('chat');
      set({
        chatStatus,
        activeSession: null,
        chatTimerSessionId: null,
        liveMessages: [],
        liveMessagesRoomId: null,
        bufferedMessages: [],
        hasSeededChatCountdown: false,
        hasHandledTimerExpiration: false,
        hasCompletedChat: false,
        pendingAutoDisconnect: false,
        pendingChatCompleted: false,
      });
      return;
    }
    if (chatStatus !== 'active' && get().chatStatus === 'active') {
      get().stopChatTimer();
      socketService.clearRoomMembership('chat');
    }
    set({chatStatus});
  },

  setTimer: timer => set({timer}),

  decrementTimer: () =>
    set(state => ({
      timer: Math.max(0, state.timer - 1),
    })),

  startTimer: seconds => {
    const currentInterval = get().queueTimerRef;
    if (currentInterval) {
      clearInterval(currentInterval);
    }

    if (!seconds || seconds <= 0) {
      console.warn('[ChatTimer] Invalid seconds for queue timer:', seconds);
      return;
    }

    console.log('[ChatTimer] Starting queue timer with', seconds, 'seconds');

    const endsAt = Date.now() + seconds * 1000;

  const interval = setInterval(() => {
  const current = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));

  // console.log('[ChatTimer] Current:', current);

  if (current <= 0) {
    console.log('[ChatTimer] Timer completed');

    const { roomId, userPayload } = get();

    console.log('[ChatTimer] Auto disconnect payload', {
      roomId,
      astroId: userPayload?.astro_id,
    });

    const emitted = socketService.emit(SOCKET_EVENTS.AUTO_DISCONNECT, {
      room_id: roomId,
      astroid: userPayload?.astro_id,
      type: 'chat',
    });

    console.log('[ChatTimer] AUTO_DISCONNECT emitted:', emitted);

    clearInterval(interval);

    set({
      queueTimeLeft: 0,
      queueTimerRef: null,
    });
  } else {
    set({
      queueTimeLeft: current,
    });
  }
}, 1000);

    set({
      queueTimeLeft: seconds,
      queueTimerRef: interval,
    });
  },

  startInitialQueueTimer: roomId => {
    const state = get();
    state.setChatStatus('queued');
    state.setQueueData({
      position: 0,
      waitTime: INITIAL_QUEUE_WAIT_SECONDS,
      estimatedWaitTime: INITIAL_QUEUE_WAIT_SECONDS,
      astrologerId: '',
      astrologerName: '',
      roomId: roomId ?? state.roomId ?? '',
      message: 'Connecting you with astrologer...',
    });
    state.startTimer(INITIAL_QUEUE_WAIT_SECONDS);
  },

  stopTimer: () => {
    const currentInterval = get().queueTimerRef;
    if (currentInterval) {
      clearInterval(currentInterval);
    }
    set({queueTimerRef: null, queueTimeLeft: 0});
  },

  setQueueTimeLeft: time => set({queueTimeLeft: time}),

  setQueueTimerRef: ref => set({queueTimerRef: ref}),

  setIsConnected: isConnected => set({isConnected}),

  setChatRoom: chatRoom => set({chatRoom}),

  setError: error => set({error}),

  setShouldNavigateToChat: shouldNavigateToChat => set({shouldNavigateToChat}),

  setShouldNavigateToCall: shouldNavigateToCall => set({shouldNavigateToCall}),

  setUserData: userData => set({userData}),

  setUserPayload: payload => set({userPayload: payload}),

  setSelectedAstrologer: selectedAstrologer => set({selectedAstrologer}),

  setChatDuration: duration => set({chatDuration: duration}),

  setTimeLeft: time => {
    const nextTime = Math.max(0, time);
    set({
      timeLeft: nextTime,
      chatTimerEndsAt:
        nextTime > 0 ? Date.now() + nextTime * 1000 : null,
    });
  },

  setIsChatTimerStarted: isChatTimerStarted => set({isChatTimerStarted}),

  setHasSeededChatCountdown: hasSeededChatCountdown =>
    set({hasSeededChatCountdown}),

  markTimerExpirationHandled: () => {
    if (get().hasHandledTimerExpiration) {
      return false;
    }
    set({hasHandledTimerExpiration: true});
    const {chatTimerSessionId, roomId} = get();
    if (chatTimerSessionId) {
      logRecovery('TIMER_RECOVERY', 'FINISHED', {
        type: 'CHAT',
        sessionId: chatTimerSessionId,
        roomId,
      });
    }
    return true;
  },

  beginChatCompletion: () => {
    if (get().hasCompletedChat) {
      return false;
    }
    set({hasCompletedChat: true});
    return true;
  },

  setPendingAutoDisconnect: pendingAutoDisconnect =>
    set({pendingAutoDisconnect}),

  setPendingChatCompleted: pendingChatCompleted => set({pendingChatCompleted}),

  flushPendingChatCompletion: () => {
    const {
      pendingAutoDisconnect,
      pendingChatCompleted,
      roomId,
      userPayload,
      chatRoom,
      queueData,
    } = get();

    if (!pendingAutoDisconnect && !pendingChatCompleted) {
      return;
    }

    if (pendingAutoDisconnect) {
      const emitted = socketService.emit(SOCKET_EVENTS.AUTO_DISCONNECT, {
        room_id: roomId,
        astroid: userPayload?.astro_id || chatRoom?.astrologerId,
        type: 'chat',
      });
      if (emitted) {
        set({pendingAutoDisconnect: false});
      }
    }

    if (get().pendingChatCompleted) {
      const astroId =
        queueData?.astrologerId ||
        chatRoom?.astrologerId ||
        userPayload?.astro_id;
      const userId =
        userPayload?.user_id || userPayload?.id || chatRoom?.userId;
      const emitted = socketService.emit(SOCKET_EVENTS.CHAT_COMPLETED, {
        room_id: roomId,
        astroId,
        userId,
      });
      socketService.emit(SOCKET_EVENTS.LEAVE_CHAT, {
        room_id: roomId,
      });
      if (emitted) {
        set({pendingChatCompleted: false});
      }
    }
  },

  syncChatTimerFromWallClock: () => {
    const {chatTimerEndsAt, chatTimerRef, hasSeededChatCountdown} = get();
    if (!chatTimerEndsAt || !hasSeededChatCountdown) {
      return;
    }

    const remainingSeconds = getRemainingChatSeconds(chatTimerEndsAt);

    if (remainingSeconds <= 0) {
      if (chatTimerRef) {
        clearInterval(chatTimerRef);
      }
      if (get().timeLeft !== 0 || chatTimerRef) {
        set({timeLeft: 0, chatTimerRef: null});
      }
      if (
        !isChatScreenMounted() &&
        get().chatStatus === 'active' &&
        !get().hasHandledTimerExpiration
      ) {
        backgroundExpiryHandler?.();
      }
      return;
    }

    if (get().timeLeft !== remainingSeconds) {
      set({timeLeft: remainingSeconds});
    }
  },

  startChatTimer: () => {
    const {chatTimerRef, chatTimerEndsAt, timeLeft} = get();
    if (chatTimerRef) {
      return;
    }

    const endsAt =
      chatTimerEndsAt ?? Date.now() + Math.max(0, timeLeft) * 1000;

    console.log('[ChatTimer] Starting chat countdown timer');

    const interval = setInterval(() => {
      get().syncChatTimerFromWallClock();
    }, 1000);

    set({chatTimerRef: interval, chatTimerEndsAt: endsAt});
  },

  stopChatTimer: () => {
    const {chatTimerRef} = get();
    if (chatTimerRef) {
      clearInterval(chatTimerRef);
    }
    set({chatTimerRef: null});
  },

  setPendingCallRequest: callRequest => set({pendingCallRequest: callRequest}),

  cancelPendingCallQueue: () =>
    set({
      pendingCallRequest: null,
      pendingCallCancelled: true,
      queueData: null,
    }),

  reset: () => {
    get().stopChatTimer();
    get().stopTimer();
    socketService.clearRoomMembership('chat');
    set(initialState);
  },
}));

export const selectMessages = (state: ChatState) => state.messages;
export const selectQueueData = (state: ChatState) => state.queueData;
export const selectTypingStatus = (state: ChatState) => state.typingStatus;
export const selectChatStatus = (state: ChatState) => state.chatStatus;
export const selectTimer = (state: ChatState) => state.timer;
export const selectRoomId = (state: ChatState) => state.roomId;
export const selectIsConnected = (state: ChatState) => state.isConnected;
export const selectChatRoom = (state: ChatState) => state.chatRoom;
export const selectError = (state: ChatState) => state.error;
export const selectShouldNavigateToChat = (state: ChatState) =>
  state.shouldNavigateToChat;
export const selectShouldNavigateToCall = (state: ChatState) =>
  state.shouldNavigateToCall;
export const selectUserData = (state: ChatState) => state.userData;
export const selectUserPayload = (state: ChatState) => state.userPayload;
export const selectSelectedAstrologer = (state: ChatState) =>
  state.selectedAstrologer;
export const selectPendingCallRequest = (state: ChatState) =>
  state.pendingCallRequest;
