import {useAuthStore} from '../../stores/auth.store';
import {getUserActiveChatCall} from '../api/activeSession/active-session.api';
import type {
  ActiveSession,
  ActiveSessionLookup,
  ActiveSessionType,
} from '../api/activeSession/active-session.types';
import {
  isChatScreenMounted,
  setChatExpiryHandler,
  useChatStore,
} from '../chat/chat.store';
import {expireActiveChat} from '../chat/chat.hooks';
import {useCallStore} from '../call/call.store';
import {
  expireCall,
  isCallEnding,
  isCallLive,
  restoreCall,
  stopCallRecovery,
  syncLiveCall,
  watchPeerRejoin,
} from '../call/call.recovery';
import {socketService} from '../socket/socket.service';
import {getNavigator, navigate} from '../navigation/NavigationService';
import type {ChatRequestPayload} from '../socket/socket.types';
import {getRemainingSeconds, logRecovery, withTimeout} from './recovery.utils';

export type RecoveryTrigger =
  | 'launch'
  | 'foreground'
  | 'reconnect'
  | 'screen_left'
  | 'peer_rejoin'
  | 'retry';

export type RecoveryOutcome =
  | 'restored'
  | 'synced'
  | 'expired'
  | 'none'
  | 'skipped'
  | 'failed';

export const REQUEST_TIMEOUT_MS = 10000;
export const RETRY_DELAYS_MS = [2000, 5000, 10000];
export const ACCEPT_GRACE_MS = 1500;
export const SCREEN_LEFT_DELAY_MS = 800;
const SOCKET_TIMEOUT_MS = 8000;
const NAVIGATION_GUARD_MS = 1500;

let inFlight: Promise<RecoveryOutcome> | null = null;
let queued: Promise<RecoveryOutcome> | null = null;
let generation = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempt = 0;
let screenLeftTimer: ReturnType<typeof setTimeout> | null = null;
let lastCallNavigationAt = 0;
let observers: (() => void)[] = [];
let uiAttached = false;

const endedSessions = new Set<string>();
// Each intake gets its own room, so an ended room is never reopened.
const endedRooms = new Set<string>();

const sessionKey = (s: {type: string; sessionId: string}) =>
  `${s.type}:${s.sessionId}`;
const roomKey = (type: ActiveSessionType, roomId: string) =>
  `${type}:${roomId}`;

const log = (stage: string, details?: Record<string, unknown>) =>
  logRecovery('SESSION_RECOVERY', stage, details);

const ids = (s: ActiveSession) => ({
  type: s.type,
  sessionId: s.sessionId,
  roomId: s.roomId,
  callId: s.callId,
});

const getAuthUserId = (): string | null => {
  const {isAuthenticated, isGuest, isInitializing, accessToken, user} =
    useAuthStore.getState();
  return isAuthenticated &&
    !isGuest &&
    !isInitializing &&
    accessToken &&
    user?.id
    ? String(user.id)
    : null;
};

/** The single authoritative session, held by the chat or call store. */
export const getActiveSession = (): ActiveSession | null => {
  const chat = useChatStore.getState();
  if (chat.chatStatus === 'active' && chat.activeSession) {
    return chat.activeSession;
  }
  const call = useCallStore.getState();
  return isCallLive(call.status) ? call.activeSession : null;
};

const isChatPending = () =>
  ['waiting', 'queued'].includes(useChatStore.getState().chatStatus);
const isCallPending = () =>
  ['waiting', 'queue_checking', 'queued', 'calling', 'ringing'].includes(
    useCallStore.getState().status,
  );

const getLiveLocal = (): {type: ActiveSessionType; roomId: string} | null => {
  const chat = useChatStore.getState();
  if (chat.chatStatus === 'active' && chat.roomId) {
    return {type: 'CHAT', roomId: String(chat.roomId)};
  }
  const call = useCallStore.getState();
  if (isCallLive(call.status) && call.roomId) {
    return {type: 'CALL', roomId: String(call.roomId)};
  }
  return null;
};

const isSameRoom = (
  local: {type: string; roomId: string} | null,
  session: ActiveSession,
) => !!local && local.type === session.type && local.roomId === session.roomId;

const hasEnded = (session: ActiveSession) =>
  endedSessions.has(sessionKey(session)) ||
  endedRooms.has(roomKey(session.type, session.roomId));

const rememberEnded = (
  type: ActiveSessionType,
  roomId: string | null,
  session: ActiveSession | null,
) => {
  if (roomId) {
    endedRooms.add(roomKey(type, String(roomId)));
  }
  if (session) {
    endedSessions.add(sessionKey(session));
  }
};

// ── Navigation ────────────────────────────────────────────────────────────

const getRouteNames = (): string[] => {
  const nav = getNavigator();
  if (!nav?.isReady?.()) {
    return [];
  }
  return (nav.getRootState()?.routes || []).map(route => route.name);
};

const openChatScreen = () => {
  const routes = getRouteNames();
  if (routes.length > 1 && routes[0] === 'Main') {
    navigate('Main');
  }
  if (!isChatScreenMounted()) {
    useChatStore.getState().setShouldNavigateToChat(true);
  }
};

const openCallScreen = () => {
  const {callId, participant} = useCallStore.getState();
  const routes = getRouteNames();
  if (!participant || !callId || routes.length === 0) {
    return false;
  }
  if (
    routes.includes('Call') ||
    Date.now() - lastCallNavigationAt < NAVIGATION_GUARD_MS
  ) {
    return true;
  }
  lastCallNavigationAt = Date.now();
  navigate('Call', {
    callId,
    participant: {
      id: participant.id,
      name: participant.name,
      image: participant.image,
    },
    isIncoming: false,
  });
  return true;
};

const openCallScreenWhenReady = (attempt = 0) => {
  if (openCallScreen() || attempt >= 20) {
    return;
  }
  const {roomId} = useCallStore.getState();
  setTimeout(() => {
    const state = useCallStore.getState();
    if (state.roomId === roomId && isCallLive(state.status)) {
      openCallScreenWhenReady(attempt + 1);
    }
  }, 250);
};

// ── Chat ──────────────────────────────────────────────────────────────────

const restoreChatState = (session: ActiveSession) => {
  const store = useChatStore.getState();
  const user = useAuthStore.getState().user;
  const sameRoom = String(store.roomId) === session.roomId;
  const userData = sameRoom ? store.userData : null;
  const userPayload = sameRoom ? store.userPayload : null;
  const selected =
    store.selectedAstrologer?.id === session.astrologerId
      ? store.selectedAstrologer
      : null;
  const gender =
    user?.gender === 'male' || user?.gender === 'female'
      ? user.gender
      : 'other';

  store.reset();
  useChatStore.setState({
    roomId: session.roomId,
    activeSession: session,
    chatStatus: 'active',
    chatDuration: session.remainingSeconds,
    chatRoom: {
      roomId: session.roomId,
      astrologerId: session.astrologerId,
      astrologerName: session.astrologerName,
      userId: session.userId,
      status: 'active',
      maximumTime: 0,
    },
    selectedAstrologer: selected || {
      id: session.astrologerId,
      name: session.astrologerName,
      displayName: session.astrologerName,
      rating: 0,
      experience: '',
      skills: [],
      isAvailableForChat: true,
    },
    // ChatCallScreen only renders ChatScreen when userData is present.
    userData: userData || {
      name: user?.name || '',
      gender,
      dateOfBirth: user?.dateOfBirth || '',
      placeOfBirth: user?.placeOfBirth || user?.birthPlace || '',
      birthTime: user?.birthTime || '',
    },
    // Only the identifiers are read after acceptance; this is never emitted.
    userPayload:
      userPayload ||
      ({
        user_id: session.userId,
        astro_id: session.astrologerId,
        room_id: session.roomId,
      } as ChatRequestPayload),
  });
};

const isChatStillActive = (session: ActiveSession) => {
  const {chatStatus, activeSession} = useChatStore.getState();
  return (
    chatStatus === 'active' && activeSession?.sessionId === session.sessionId
  );
};

const recoverChat = async (
  session: ActiveSession,
  endsAt: number,
  isLive: boolean,
  gen: number,
): Promise<RecoveryOutcome> => {
  if (isLive) {
    const {chatRoom} = useChatStore.getState();
    useChatStore.setState({
      activeSession: session,
      chatRoom: chatRoom && {
        ...chatRoom,
        astrologerId: chatRoom.astrologerId || session.astrologerId,
        userId: chatRoom.userId || session.userId,
      },
    });
  } else {
    restoreChatState(session);
  }
  useChatStore.getState().syncChatTimer(session.sessionId, endsAt);
  log('SESSION_RESTORED', {...ids(session), resumed: isLive});

  const socket = await socketService.ensureConnected(SOCKET_TIMEOUT_MS);
  logRecovery('CHAT_RECOVERY', 'SOCKET_CONNECT', {
    roomId: session.roomId,
    connected: !!socket,
    socketId: socket?.id,
  });
  if (gen !== generation || !isChatStillActive(session)) {
    return 'skipped';
  }
  if (getRemainingSeconds(endsAt) <= 0) {
    expireActiveChat();
    return 'expired';
  }
  if (socket) {
    // Without a connection, SocketService joins on its next `connect`.
    socketService.joinChatRoom(session.roomId, session.userId);
  }
  openChatScreen();
  return isLive ? 'synced' : 'restored';
};

// ── Call ──────────────────────────────────────────────────────────────────

const recoverCall = (
  session: ActiveSession,
  endsAt: number,
  isLive: boolean,
): RecoveryOutcome => {
  if (isLive) {
    if (isCallEnding()) {
      return 'skipped';
    }
    syncLiveCall(session, endsAt);
  } else {
    restoreCall(session, endsAt);
  }
  log('SESSION_RESTORED', {...ids(session), resumed: isLive});
  if (isCallEnding() || !isCallLive()) {
    return 'expired';
  }
  openCallScreenWhenReady();
  return isLive ? 'synced' : 'restored';
};

// ── Orchestration ─────────────────────────────────────────────────────────

const expireLocal = (type: ActiveSessionType) =>
  type === 'CHAT' ? expireActiveChat() : expireCall();

/** Shows a live local session again when the backend cannot be reached. */
const reopenLocalSession = () => {
  const local = getLiveLocal();
  if (local?.type === 'CHAT') {
    openChatScreen();
  } else if (local?.type === 'CALL' && !isCallEnding()) {
    openCallScreenWhenReady();
  }
};

const clearRetry = () => {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
};

const scheduleRetry = () => {
  if (retryTimer || retryAttempt >= RETRY_DELAYS_MS.length) {
    return;
  }
  retryTimer = setTimeout(() => {
    retryTimer = null;
    recoverActiveSession('retry');
  }, RETRY_DELAYS_MS[retryAttempt++]);
};

const isPendingSameRoom = (session: ActiveSession) =>
  session.type === 'CHAT'
    ? isChatPending() &&
      String(useChatStore.getState().roomId) === session.roomId
    : isCallPending() &&
      String(useCallStore.getState().roomId) === session.roomId;

const run = async (trigger: RecoveryTrigger): Promise<RecoveryOutcome> => {
  const userId = getAuthUserId();
  if (!userId) {
    return 'skipped';
  }
  const gen = generation;
  const isStale = () => gen !== generation || getAuthUserId() !== userId;
  const before = getLiveLocal();

  log('START', {trigger});
  log('API_REQUEST', {trigger});

  let result: ActiveSessionLookup;
  try {
    const response = await withTimeout(
      getUserActiveChatCall(),
      REQUEST_TIMEOUT_MS,
      null,
    );
    if (!response) {
      throw new Error('timeout');
    }
    result = response;
  } catch (error: any) {
    log('FAILED', {trigger, reason: 'api_error', error: error?.message});
    if (!isStale()) {
      reopenLocalSession();
      scheduleRetry();
    }
    return 'failed';
  }

  const receivedAt = Date.now();
  if (isStale()) {
    return 'skipped';
  }
  retryAttempt = 0;
  clearRetry();
  log('API_SUCCESS', {trigger, result: result.status});

  if (result.status === 'none' || result.status === 'invalid') {
    if (result.status === 'invalid') {
      log('FAILED', {trigger, reason: `invalid_${result.reason}`});
    }
    // A call or chat still running in this process keeps its screen.
    reopenLocalSession();
    return 'none';
  }

  const session: ActiveSession = {
    ...result.session,
    userId: result.session.userId || userId,
  };
  log('SESSION_TYPE', {
    ...ids(session),
    remainingSeconds: session.remainingSeconds,
  });

  const endsAt = receivedAt + session.remainingSeconds * 1000;

  // Give an in-flight acceptance event the chance to finish normally.
  if (result.status === 'active' && isPendingSameRoom(session)) {
    await new Promise<void>(resolve => setTimeout(resolve, ACCEPT_GRACE_MS));
    if (isStale()) {
      return 'skipped';
    }
  }

  if (hasEnded(session) || (before && !getLiveLocal())) {
    log('COMPLETED', {...ids(session), outcome: 'ended_locally'});
    return 'skipped';
  }

  const local = getLiveLocal();
  const isLive = isSameRoom(local, session);
  const current = getActiveSession();
  if (
    (local && !isLive) ||
    (isLive && current && current.sessionId !== session.sessionId)
  ) {
    log('FAILED', {...ids(session), reason: 'another_session_active'});
    return 'skipped';
  }

  if (result.status === 'expired' || getRemainingSeconds(endsAt) <= 0) {
    rememberEnded(session.type, session.roomId, session);
    if (isLive) {
      expireLocal(session.type);
    }
    return 'expired';
  }

  if (
    !isLive &&
    (isChatPending() || isCallPending()) &&
    !isPendingSameRoom(session)
  ) {
    log('FAILED', {...ids(session), reason: 'another_request_pending'});
    return 'skipped';
  }

  return session.type === 'CHAT'
    ? recoverChat(session, endsAt, isLive, gen)
    : recoverCall(session, endsAt, isLive);
};

/** Checks the backend for an active session. Concurrent calls share one run. */
export const recoverActiveSession = (
  trigger: RecoveryTrigger,
): Promise<RecoveryOutcome> => {
  if (!getAuthUserId()) {
    return Promise.resolve('skipped');
  }
  observeSessions();
  if (inFlight) {
    if (trigger !== 'screen_left') {
      return inFlight;
    }
    // The running check may already have opened the screen that was left.
    if (!queued) {
      queued = inFlight.then(() => {
        queued = null;
        return recoverActiveSession(trigger);
      });
    }
    return queued;
  }
  if (trigger !== 'retry') {
    retryAttempt = 0;
    clearRetry();
  }
  const promise: Promise<RecoveryOutcome> = Promise.resolve()
    .then(() => run(trigger))
    .then(outcome => {
      if (outcome !== 'failed') {
        log('COMPLETED', {trigger, outcome});
      }
      return outcome;
    })
    .catch((error): RecoveryOutcome => {
      log('FAILED', {trigger, reason: 'unexpected', error: error?.message});
      return 'failed';
    })
    .finally(() => {
      if (inFlight === promise) {
        inFlight = null;
      }
    });
  inFlight = promise;
  return promise;
};

/** Called when ChatScreen or CallScreen unmounts. */
export const notifySessionScreenLeft = (type: ActiveSessionType) => {
  if (!uiAttached) {
    return;
  }
  if (screenLeftTimer) {
    clearTimeout(screenLeftTimer);
  }
  screenLeftTimer = setTimeout(() => {
    screenLeftTimer = null;
    const local = getLiveLocal();
    if (!uiAttached || !local || local.type !== type) {
      return;
    }
    const visible =
      type === 'CHAT'
        ? isChatScreenMounted()
        : getRouteNames().includes('Call');
    if (!visible && !(type === 'CALL' && isCallEnding())) {
      recoverActiveSession('screen_left');
    }
  }, SCREEN_LEFT_DELAY_MS);
};

/** Tracks session endings for the lifetime of the process. */
const observeSessions = () => {
  if (observers.length) {
    return;
  }
  setChatExpiryHandler(() => {
    expireActiveChat();
  });
  observers = [
    useChatStore.subscribe((state, prev) => {
      if (prev.chatStatus === 'active' && state.chatStatus !== 'active') {
        rememberEnded('CHAT', prev.roomId, prev.activeSession);
      }
    }),
    useCallStore.subscribe((state, prev) => {
      if (isCallLive(prev.status) && !isCallLive(state.status)) {
        rememberEnded('CALL', prev.roomId, prev.activeSession);
        stopCallRecovery();
      }
    }),
    socketService.addConnectListener(() => {
      // SocketService rejoins the chat room itself; resync the deadline.
      if (getLiveLocal() && !inFlight) {
        recoverActiveSession('reconnect');
      }
    }),
    watchPeerRejoin(() => {
      recoverActiveSession('peer_rejoin');
    }),
  ];
};

export const startActiveSessionRecovery = () => {
  observeSessions();
  uiAttached = true;
  return recoverActiveSession('launch');
};

/** Observers outlive the UI, which InternetProvider unmounts when offline. */
export const detachActiveSessionRecovery = () => {
  uiAttached = false;
  clearRetry();
};

/** Invalidates in-flight work when the signed-in user changes. */
export const resetActiveSessionRecovery = () => {
  generation += 1;
  uiAttached = false;
  observers.forEach(stop => stop());
  observers = [];
  setChatExpiryHandler(null);
  clearRetry();
  if (screenLeftTimer) {
    clearTimeout(screenLeftTimer);
    screenLeftTimer = null;
  }
  retryAttempt = 0;
  inFlight = null;
  queued = null;
  lastCallNavigationAt = 0;
  endedSessions.clear();
  endedRooms.clear();
};
