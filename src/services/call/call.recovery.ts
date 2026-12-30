import {Platform, PermissionsAndroid} from 'react-native';
import {useCallStore} from './call.store';
import {callTimerService} from './call.timer';
import {signalingService} from './signaling.service';
import {
  webRTCService,
  setupWebRTCListeners,
  setPeerRejoinHandler,
} from './webrtc.service';
import {callRecordingService} from './call-recording.service';
import {socketService} from '../socket/socket.service';
import type {ActiveSession} from '../api/activeSession/active-session.types';
import {getRemainingSeconds, logRecovery} from '../session/recovery.utils';

export const PEER_JOINED_WAIT_MS = 2000;
// The astrologer app rejoins every 8s, so this window must be shorter.
export const ANSWER_TIMEOUT_MS = 6000;
export const MEDIA_TIMEOUT_MS = 12000;
export const MAX_NEGOTIATION_ATTEMPTS = 3;
const PEER_REJOIN_GRACE_MS = 6000;
const SOCKET_TIMEOUT_MS = 10000;
const DISCONNECTED_GRACE_MS = 5000;

export const CALL_RECOVERY_ERROR =
  'Could not reconnect call audio. Tap to retry.';
const MIC_ERROR = 'Allow microphone access, then tap to retry.';
const NETWORK_ERROR = 'Waiting for the network. Tap to retry.';

/** End-call actions owned by a mounted useCall hook. */
export interface CallController {
  endCall: (args: {roomId: string; astroId: string}) => Promise<void>;
  cleanupCall: () => Promise<void>;
}

const controllers: CallController[] = [];

export const registerCallController = (controller: CallController) => {
  controllers.push(controller);
  return () => {
    const index = controllers.indexOf(controller);
    if (index >= 0) {
      controllers.splice(index, 1);
    }
  };
};

const getController = () => controllers[controllers.length - 1];

interface Recovery {
  roomId: string;
  sessionId: string;
  attempts: number;
  phase:
    | 'idle'
    | 'preparing'
    | 'waiting_peer'
    | 'waiting_answer'
    | 'waiting_media';
  timer: ReturnType<typeof setTimeout> | null;
  stopWatching: () => void;
}

let recovery: Recovery | null = null;
let rejoinCheck: ReturnType<typeof setTimeout> | null = null;
let endingRoomId: string | null = null;
let deferredEnd: (() => void) | null = null;
let deadline = 0;

const LIVE_STATUSES = [
  'connecting',
  'connecting_webrtc',
  'creating_offer',
  'sending_offer',
  'waiting_answer',
  'creating_answer',
  'waiting_connection',
  'connected',
];

/** Accepted calls, excluding requests still waiting for the astrologer. */
export const isCallLive = (status = useCallStore.getState().status) =>
  LIVE_STATUSES.includes(status);

export const markCallEnding = (roomId: string | null) => {
  endingRoomId = roomId;
  stopCallRecovery();
};

export const isCallEnding = () =>
  !!endingRoomId && endingRoomId === useCallStore.getState().roomId;

const isCurrent = (session: Recovery) => {
  const state = useCallStore.getState();
  return (
    recovery === session &&
    state.roomId === session.roomId &&
    state.activeSession?.sessionId === session.sessionId &&
    isCallLive(state.status) &&
    !isCallEnding()
  );
};

const clearTimer = (session: Recovery) => {
  if (session.timer) {
    clearTimeout(session.timer);
    session.timer = null;
  }
};

const setTimer = (session: Recovery, ms: number, fn: () => void) => {
  clearTimer(session);
  session.timer = setTimeout(() => {
    session.timer = null;
    if (isCurrent(session)) {
      fn();
    }
  }, ms);
};

export const stopCallRecovery = () => {
  if (recovery) {
    clearTimer(recovery);
    recovery.stopWatching();
    recovery = null;
  }
  if (rejoinCheck) {
    clearTimeout(rejoinCheck);
    rejoinCheck = null;
  }
  webRTCService.setRecoveryHandlers(null);
};

const ids = () => {
  const {roomId, callId, activeSession} = useCallStore.getState();
  return {roomId, callId, sessionId: activeSession?.sessionId};
};

const runWhenControllable = (action: () => void) => {
  if (getController()) {
    action();
  } else {
    // The app tree is unmounted (e.g. offline); finish once it returns.
    deferredEnd = action;
  }
};

export const flushDeferredCallEnd = () => {
  if (deferredEnd && getController()) {
    const action = deferredEnd;
    deferredEnd = null;
    action();
  }
};

/** Ends the live call through the existing endCall flow, exactly once. */
export const expireCall = () => {
  const {roomId, calleeId} = useCallStore.getState();
  if (!roomId || isCallEnding()) {
    return;
  }
  markCallEnding(roomId);
  runWhenControllable(() => {
    const state = useCallStore.getState();
    if (state.roomId === roomId && isCallLive(state.status)) {
      getController()?.endCall({roomId, astroId: calleeId || ''});
    }
  });
};

const endRemotely = () => {
  const {roomId} = useCallStore.getState();
  if (!roomId || isCallEnding()) {
    return;
  }
  markCallEnding(roomId);
  runWhenControllable(() => {
    if (useCallStore.getState().roomId === roomId) {
      getController()?.cleanupCall();
    }
  });
};

const bindSignaling = () => {
  setupWebRTCListeners();
  webRTCService.ensureStateCallback(state => {
    useCallStore.setState({
      localStream: state.localStream,
      remoteStream: state.remoteStream,
      isMuted: state.isMuted,
      error: state.error,
      status: state.status,
    });
  });
  signalingService.ensureListeners({
    onCallAccepted: () => {},
    onCallRejected: endRemotely,
    onCallEnded: endRemotely,
  });
};

const fail = (session: Recovery, reason: string, message: string) => {
  clearTimer(session);
  session.phase = 'idle';
  logRecovery('SESSION_RECOVERY', 'FAILED', {
    ...ids(),
    reason,
    ...webRTCService.getSnapshot(),
  });
  useCallStore.setState({
    recoveryStatus: 'failed',
    status: 'connecting',
    error: message,
  });
};

const hasMicPermission = async () => {
  if (Platform.OS !== 'android') {
    return true;
  }
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
};

const retryOrFail = (session: Recovery, reason: string) => {
  if (!isCurrent(session)) {
    return;
  }
  if (session.attempts >= MAX_NEGOTIATION_ATTEMPTS) {
    fail(session, reason, CALL_RECOVERY_ERROR);
    return;
  }
  session.phase = 'idle';
  negotiate(session);
};

const sendOffer = async (session: Recovery, trigger: string) => {
  if (!isCurrent(session) || session.phase !== 'waiting_peer') {
    return;
  }
  clearTimer(session);
  session.phase = 'waiting_answer';
  logRecovery('CALL_RECOVERY', 'PEER_RECOVERY', {
    ...ids(),
    attempt: session.attempts,
    trigger,
  });
  try {
    const sent = await webRTCService.negotiateRecovery();
    if (!isCurrent(session) || session.phase !== 'waiting_answer') {
      return;
    }
    if (!sent) {
      fail(session, 'offer_not_sent', NETWORK_ERROR);
      return;
    }
    setTimer(session, ANSWER_TIMEOUT_MS, () =>
      retryOrFail(session, 'no_answer'),
    );
  } catch (error: any) {
    logRecovery('CALL_RECOVERY', 'SDP_NEGOTIATION', {
      ...ids(),
      step: 'offer_failed',
      error: error?.message,
    });
    retryOrFail(session, 'offer_failed');
  }
};

const negotiate = async (session: Recovery, peerAlreadyJoined = false) => {
  if (!isCurrent(session) || session.phase !== 'idle') {
    return;
  }
  clearTimer(session);
  session.phase = 'preparing';
  session.attempts += 1;
  webRTCService.resetPeerForRecovery();
  useCallStore.setState({
    recoveryStatus: 'connecting',
    status: 'connecting',
    error: null,
  });

  try {
    if (!(await hasMicPermission())) {
      throw new Error('denied');
    }
    await webRTCService.prepareRecoveryAudio();
  } catch {
    if (isCurrent(session)) {
      fail(session, 'microphone_unavailable', MIC_ERROR);
    }
    return;
  }
  if (!isCurrent(session)) {
    return;
  }

  const socket = await socketService.ensureConnected(SOCKET_TIMEOUT_MS);
  logRecovery('CALL_RECOVERY', 'SOCKET_CONNECT', {
    ...ids(),
    connected: !!socket,
    socketId: socket?.id,
  });
  if (!isCurrent(session)) {
    return;
  }
  if (!socket) {
    fail(session, 'socket_unavailable', NETWORK_ERROR);
    return;
  }
  bindSignaling();

  if (getRemainingSeconds(deadline) <= 0) {
    expireCall();
    return;
  }

  session.phase = 'waiting_peer';
  if (peerAlreadyJoined) {
    socketService.markRoomJoined('call', session.roomId);
    await sendOffer(session, 'peer_joined');
    return;
  }
  if (!socketService.joinCallRoom(session.roomId, true)) {
    fail(session, 'join_not_sent', NETWORK_ERROR);
    return;
  }
  // The server may not repeat peer_joined for a rejoining participant.
  setTimer(session, PEER_JOINED_WAIT_MS, () =>
    sendOffer(session, 'peer_joined_timeout'),
  );
};

const isMediaDown = () => {
  const {lost, connectionState, iceConnectionState} =
    webRTCService.getSnapshot();
  return lost || [connectionState, iceConnectionState].includes('disconnected');
};

/** Calls accepted in this process keep their peer unless it is down. */
const shouldKeepPeer = () =>
  webRTCService.getSnapshot().connected ||
  (useCallStore.getState().recoveryStatus === 'idle' && !isMediaDown());

const checkAfterPeerRejoin = (session: Recovery) => {
  if (session.timer) {
    return;
  }
  setTimer(session, PEER_REJOIN_GRACE_MS, () => {
    if (!shouldKeepPeer()) {
      session.attempts = 0;
      negotiate(session, true);
    }
  });
};

const rejoinSignaling = async (session: Recovery) => {
  const socket = await socketService.ensureConnected(SOCKET_TIMEOUT_MS);
  logRecovery('CALL_RECOVERY', 'SOCKET_CONNECT', {
    ...ids(),
    connected: !!socket,
    socketId: socket?.id,
  });
  if (!socket || !isCurrent(session)) {
    return;
  }
  bindSignaling();
  socketService.joinCallRoom(session.roomId);
};

const begin = (active: ActiveSession): Recovery => {
  stopCallRecovery();
  const session: Recovery = {
    roomId: active.roomId,
    sessionId: active.sessionId,
    attempts: 0,
    phase: 'idle',
    timer: null,
    stopWatching: () => {},
  };
  recovery = session;

  webRTCService.setRecoveryHandlers({
    onPeerJoined: () => {
      if (!isCurrent(session)) {
        return;
      }
      if (session.phase === 'waiting_peer') {
        sendOffer(session, 'peer_joined');
      } else if (session.phase === 'idle') {
        if (shouldKeepPeer()) {
          checkAfterPeerRejoin(session);
        } else {
          // The astrologer is back in the room and waiting for an offer.
          session.attempts = 0;
          negotiate(session, true);
        }
      }
    },
    onAnswer: () => {
      if (isCurrent(session) && session.phase === 'waiting_answer') {
        session.phase = 'waiting_media';
        useCallStore.setState({status: 'waiting_connection'});
        setTimer(session, MEDIA_TIMEOUT_MS, () =>
          retryOrFail(session, 'ice_timeout'),
        );
      }
    },
    onMediaConnected: () => {
      if (isCurrent(session)) {
        clearTimer(session);
        session.phase = 'idle';
        session.attempts = 0;
        useCallStore.setState({recoveryStatus: 'connected', error: null});
      }
    },
    onMediaLost: () => {
      if (
        isCurrent(session) &&
        session.phase !== 'preparing' &&
        session.phase !== 'waiting_peer'
      ) {
        clearTimer(session);
        retryOrFail(session, 'ice_failed');
      }
    },
  });

  session.stopWatching = socketService.addConnectListener(() => {
    if (!isCurrent(session) || session.phase === 'preparing') {
      return;
    }
    if (shouldKeepPeer()) {
      rejoinSignaling(session);
    } else {
      // Signaling sent on the old connection is lost.
      session.phase = 'idle';
      session.attempts = 0;
      negotiate(session);
    }
  });
  return session;
};

const syncTimer = (active: ActiveSession, endsAt: number) => {
  deadline = endsAt;
  useCallStore.setState({activeSession: active});
  callTimerService.syncCountdown(active.sessionId, endsAt, expireCall);
};

/** Rebuilds an accepted call that this process has no media for. */
export const restoreCall = (active: ActiveSession, endsAt: number) => {
  stopCallRecovery();
  endingRoomId = null;
  deferredEnd = null;
  if (webRTCService.getRoomId()) {
    webRTCService.cleanup();
  }
  webRTCService.resetPeerForRecovery();
  callTimerService.stopCountdown();
  callRecordingService.resetForNewCall();

  const socket = socketService.getSocket() as any;
  // A late acceptance must not restart the normal flow for this call.
  socket?.off('callAcceptedByAstrologer');
  socket?.off('call_rejected_by_astrologer');

  const previous = useCallStore.getState();
  const sameRoom = previous.roomId === active.roomId;
  const callId = active.callId || active.roomId;
  const calleeId =
    active.astrologerId || (sameRoom ? previous.calleeId : '') || '';

  previous.reset();
  useCallStore.setState({
    activeSession: active,
    recoveryStatus: 'connecting',
    callId,
    callerId: active.userId,
    calleeId,
    roomId: active.roomId,
    participant: {
      id: calleeId,
      name: active.astrologerName,
      image: (sameRoom && previous.participant?.image) || '',
    },
    status: 'connecting',
  });
  webRTCService.setCallInfo({
    callId,
    callerId: active.userId,
    calleeId,
    room_id: active.roomId,
  });

  syncTimer(active, endsAt);
  if (isCallEnding()) {
    return;
  }
  negotiate(begin(active));
};

/** Reconciles a call that is still live in this process. */
export const syncLiveCall = (active: ActiveSession, endsAt: number) => {
  if (isCallEnding()) {
    return;
  }
  syncTimer(active, endsAt);
  if (isCallEnding()) {
    return;
  }

  const snapshot = webRTCService.getSnapshot();
  logRecovery('CALL_RECOVERY', 'RTC_STATE_CHECK', {...ids(), ...snapshot});

  let session = recovery && isCurrent(recovery) ? recovery : null;
  if (!session) {
    const {status} = useCallStore.getState();
    const negotiatingNormally =
      status !== 'connected' &&
      (!snapshot.lost || !webRTCService.hasNegotiated());
    if (negotiatingNormally) {
      // The normal accept flow is still setting up this call.
      return;
    }
    session = begin(active);
  }

  if (snapshot.connected) {
    webRTCService.restoreAudioSettings();
    webRTCService.verifyMediaFlow();
    rejoinSignaling(session);
    return;
  }
  if (session.phase !== 'idle') {
    return;
  }

  const current = session;
  const restart = () => {
    current.attempts = 0;
    negotiate(current);
  };
  const transient =
    !snapshot.lost &&
    [snapshot.connectionState, snapshot.iceConnectionState].includes(
      'disconnected',
    );
  if (transient) {
    rejoinSignaling(current);
    setTimer(current, DISCONNECTED_GRACE_MS, () => {
      if (!webRTCService.getSnapshot().connected) {
        restart();
      }
    });
    return;
  }
  if (!snapshot.lost && useCallStore.getState().recoveryStatus === 'idle') {
    // A call accepted in this process keeps its peer unless it fails.
    rejoinSignaling(current);
    return;
  }
  restart();
};

export const retryCallRecovery = () => {
  if (recovery && isCurrent(recovery) && recovery.phase === 'idle') {
    recovery.attempts = 0;
    negotiate(recovery);
  }
};

/**
 * Watches for the astrologer rejoining a call accepted in this process.
 * `onRejoin` asks the backend to confirm the session before renegotiating.
 */

export const watchPeerRejoin = (onRejoin: () => void) => {
  setPeerRejoinHandler(() => {
    if (rejoinCheck) {
      return;
    }
    const {roomId} = useCallStore.getState();
    rejoinCheck = setTimeout(() => {
      rejoinCheck = null;
      const state = useCallStore.getState();
      if (
        state.roomId === roomId &&
        isCallLive(state.status) &&
        isMediaDown()
      ) {
        onRejoin();
      }
    }, PEER_REJOIN_GRACE_MS);
  });
  return () => {
    setPeerRejoinHandler(null);
    if (rejoinCheck) {
      clearTimeout(rejoinCheck);
      rejoinCheck = null;
    }
  };
};
