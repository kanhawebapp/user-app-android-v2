/**
 * @format
 */

import React from 'react';
import {AppState} from 'react-native';
import renderer, {act} from 'react-test-renderer';

const mockGraphql = jest.fn();
const mockSockets: any[] = [];
const mockPeers: any[] = [];
let mockAutoConnect = true;
let mockSocketSeq = 0;

jest.mock('../src/services/api/graphql.client', () => ({
  graphqlRequest: (...args: any[]) => mockGraphql(...args),
}));
jest.mock('../src/stores/auth.store', () => {
  const {create} = require('zustand');
  return {useAuthStore: create(() => ({}))};
});
jest.mock('../src/services/analytics/AnalyticsService', () => ({
  __esModule: true,
  default: new Proxy({}, {get: () => () => {}}),
}));
jest.mock('../src/services/meta/MetaAppEvents', () => ({
  logMetaConsultationStarted: () => {},
}));
jest.mock('react-native-incall-manager', () => ({
  __esModule: true,
  default: new Proxy({}, {get: () => () => {}}),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({canGoBack: () => true, goBack: () => {}}),
  CommonActions: {navigate: (payload: any) => payload},
}));
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {addEventListener: () => () => {}},
}));
jest.mock('../src/services/call/call-recording.service', () => ({
  callRecordingService: {
    resetForNewCall: jest.fn(),
    startRecording: jest.fn(async () => {}),
    stopAndUpload: jest.fn(async () => {}),
  },
}));

jest.mock('socket.io-client', () => {
  const {EventEmitter} = require('events');
  return {
    io: () => {
      const bus = new EventEmitter();
      const socket: any = {
        connected: false,
        id: undefined,
        sent: [] as any[],
        on: (e: string, l: any) => bus.on(e, l),
        once: (e: string, l: any) => bus.once(e, l),
        off: (e: string, l?: any) =>
          l ? bus.off(e, l) : bus.removeAllListeners(e),
        listenerCount: (e: string) => bus.listenerCount(e),
        emit: (e: string, d: any) => socket.sent.push({event: e, data: d}),
        receive: (e: string, d: any) => bus.emit(e, d),
        open: () => {
          socket.connected = true;
          socket.id = `sock-${++mockSocketSeq}`;
          bus.emit('connect');
        },
        drop: () => {
          socket.connected = false;
          socket.id = undefined;
          bus.emit('disconnect', 'transport close');
        },
        connect: () => {
          if (mockAutoConnect && !socket.connected) {
            Promise.resolve().then(() => !socket.connected && socket.open());
          }
        },
        disconnect: () => socket.drop(),
      };
      mockSockets.push(socket);
      socket.connect();
      return socket;
    },
  };
});

jest.mock('react-native-webrtc', () => {
  const makeStream = (id: string) => {
    const track = {
      id,
      kind: 'audio',
      enabled: true,
      readyState: 'live',
      stop() {
        this.readyState = 'ended';
      },
    };
    return {getTracks: () => [track], getAudioTracks: () => [track], track};
  };
  class RTCPeerConnection {
    connectionState = 'new';
    iceConnectionState = 'new';
    signalingState = 'stable';
    remoteDescription: any = null;
    senders: any[] = [];
    candidates: any[] = [];
    ontrack: any;
    onicecandidate: any;
    oniceconnectionstatechange: any;
    onconnectionstatechange: any;
    constructor() {
      mockPeers.push(this);
    }
    getSenders() {
      return this.senders;
    }
    getTransceivers() {
      return [];
    }
    addTrack(track: any) {
      this.senders.push({track});
    }
    async createOffer() {
      return {type: 'offer', sdp: `a=ice-ufrag:local${mockPeers.length}\r\n`};
    }
    async setLocalDescription() {
      this.signalingState = 'have-local-offer';
      this.onicecandidate?.({
        candidate: {candidate: 'c ufrag local', sdpMid: '0', sdpMLineIndex: 0},
      });
    }
    async setRemoteDescription(d: any) {
      this.remoteDescription = d;
      this.signalingState = 'stable';
      this.ontrack?.({track: {}, streams: [makeStream('remote')]});
    }
    async addIceCandidate(c: any) {
      this.candidates.push(c);
    }
    async getStats() {
      return new Map<string, any>([
        ['a', {type: 'inbound-rtp', kind: 'audio', bytesReceived: 100}],
        ['b', {type: 'outbound-rtp', kind: 'audio', bytesSent: 100}],
      ]);
    }
    close() {
      this.connectionState = 'closed';
    }
    setIce(state: string) {
      this.iceConnectionState = state;
      this.connectionState = state;
      this.oniceconnectionstatechange?.();
      this.onconnectionstatechange?.();
    }
  }
  class Desc {
    constructor(d: any) {
      Object.assign(this, d);
    }
  }
  return {
    RTCPeerConnection,
    RTCIceCandidate: Desc,
    RTCSessionDescription: Desc,
    MediaStream: function () {
      return makeStream('remote');
    },
    mediaDevices: {getUserMedia: async () => makeStream('local')},
  };
});

import {useAuthStore} from '../src/stores/auth.store';
import {parseActiveSession} from '../src/services/api/activeSession/active-session.api';
import {
  useChatStore,
  setChatScreenMounted,
} from '../src/services/chat/chat.store';
import {useCallStore} from '../src/services/call/call.store';
import {useCall} from '../src/services/call/call.hooks';
import {callTimerService} from '../src/services/call/call.timer';
import {webRTCService} from '../src/services/call/webrtc.service';
import {
  ANSWER_TIMEOUT_MS,
  MAX_NEGOTIATION_ATTEMPTS,
  PEER_JOINED_WAIT_MS,
  stopCallRecovery,
} from '../src/services/call/call.recovery';
import {socketService} from '../src/services/socket/socket.service';
import {setNavigator} from '../src/services/navigation/NavigationService';
import {
  ACCEPT_GRACE_MS,
  RETRY_DELAYS_MS,
  SCREEN_LEFT_DELAY_MS,
  getActiveSession,
  notifySessionScreenLeft,
  recoverActiveSession,
  resetActiveSessionRecovery,
  startActiveSessionRecovery,
} from '../src/services/session/activeSessionRecovery';
import {useActiveSessionRecovery} from '../src/hooks/useActiveSessionRecovery';
import {useChatMessages} from '../src/screens/main/chat/hooks/useChatMessages';
import {useChatSocket} from '../src/screens/main/chat/hooks/useChatSocket';
import {useChatHistorySync} from '../src/screens/main/chat/hooks/useChatHistorySync';
import {useChatTimer} from '../src/screens/main/chat/hooks/useChatTimer';

const chat = {
  type: 'CHAT',
  roomId: 'room-chat',
  callId: null,
  sessionId: 'sess-chat',
  userId: 'user-1',
  astrologerId: 'astro-1',
  astrologerName: 'Guru',
  intakeId: 'intake-1',
  remainingSeconds: 720,
};
const call = {
  ...chat,
  type: 'CALL',
  roomId: 'room-call',
  callId: 'call-1',
  sessionId: 'sess-call',
  remainingSeconds: 650,
};

let serverSession: any;
let history: any[];
let routes: {name: string}[];
let trees: renderer.ReactTestRenderer[];
const navigateSpy = jest.fn(({name}: any) => routes.push({name}));

const sock = () => mockSockets[mockSockets.length - 1];
const sent = (event: string) =>
  mockSockets.flatMap(s => s.sent).filter((m: any) => m.event === event);
const apiCalls = () =>
  mockGraphql.mock.calls.filter(c => c[0] === 'GetUserActiveChatCall').length;
const advance = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

const mount = async <T,>(hook: () => T) => {
  const ref: {current: T} = {current: undefined as any};
  const Probe = () => {
    ref.current = hook();
    return null;
  };
  let tree: any;
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  trees.push(tree);
  return {ref, unmount: () => act(() => tree.unmount())};
};

const recover = async (trigger: any = 'foreground') => {
  let outcome: any;
  await act(async () => {
    const p = recoverActiveSession(trigger);
    await jest.advanceTimersByTimeAsync(10);
    outcome = await p;
  });
  await advance();
  return outcome;
};

const answer = (ufrag = 'remote1') =>
  act(async () => {
    sock().receive('answer', {
      room_id: call.roomId,
      answer: {type: 'answer', sdp: `a=ice-ufrag:${ufrag}\r\n`},
    });
    await jest.advanceTimersByTimeAsync(0);
  });

const connectCall = async () => {
  serverSession = call;
  await recover('launch');
  await act(async () => {
    sock().receive('peer_joined', {room_id: call.roomId});
    await jest.advanceTimersByTimeAsync(0);
  });
  await answer();
  await act(async () => mockPeers[mockPeers.length - 1].setIce('connected'));
};

const noop = () => {};
const useChatScreen = () => {
  const roomId = useChatStore(s => s.roomId) || '';
  const chatStatus = useChatStore(s => s.chatStatus);
  const chatDuration = useChatStore(s => s.chatDuration);
  const socket = socketService.getSocket();
  React.useEffect(() => {
    setChatScreenMounted(true);
    return () => setChatScreenMounted(false);
  }, []);
  const messages = useChatMessages({
    socket,
    roomId,
    userId: 'user-1',
    astrologerId: 'astro-1',
    astrologerName: 'Guru',
    chatStatus,
  });
  const {refreshHistory} = useChatHistorySync({
    roomId,
    socket,
    onHistory: messages.mergeHistory,
  });
  useChatSocket({
    roomId,
    userId: 'user-1',
    onReceiveMessage: messages.addMessage,
    onTyping: noop,
    onChatCompleted: noop,
    onRechargeSuccess: noop,
    onRechargeFail: noop,
    onReconnected: refreshHistory,
  });
  const {timeLeft} = useChatTimer({chatStatus, chatDuration});
  return {...messages, timeLeft};
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  mockSockets.length = 0;
  mockPeers.length = 0;
  mockAutoConnect = true;
  serverSession = null;
  history = [];
  routes = [{name: 'Main'}];
  trees = [];
  navigateSpy.mockClear();
  mockGraphql.mockReset();
  mockGraphql.mockImplementation(async (op: string) =>
    op === 'GetChatMessages'
      ? {getChatMessages: history}
      : {
          getUserActiveChatCall: {
            success: !!serverSession,
            message: '',
            data: serverSession,
          },
        },
  );
  useAuthStore.setState({
    isAuthenticated: true,
    isGuest: false,
    isInitializing: false,
    accessToken: 'token',
    user: {id: 'user-1', name: 'U'},
  } as any);
  setNavigator({
    isReady: () => true,
    getRootState: () => ({routes}),
    dispatch: navigateSpy,
  } as any);
});

afterEach(() => {
  trees.forEach(t => act(() => t.unmount()));
  resetActiveSessionRecovery();
  stopCallRecovery();
  callTimerService.stopCountdown();
  webRTCService.cleanup();
  useCallStore.getState().reset();
  useChatStore.getState().reset();
  socketService.disconnect();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('validation', () => {
  const parse = (data: any, success = true) =>
    parseActiveSession({success, data}).status;
  it('classifies responses', () => {
    expect(parseActiveSession(null).status).toBe('none');
    expect(parse(chat, false)).toBe('none');
    expect(parse(null)).toBe('none');
    expect(parse({...chat, type: 'LIVE'})).toBe('invalid');
    expect(parse({...chat, roomId: ''})).toBe('invalid');
    expect(parse({...chat, sessionId: null})).toBe('invalid');
    expect(parse({...chat, remainingSeconds: null})).toBe('invalid');
    expect(parse({...chat, remainingSeconds: 0})).toBe('expired');
    expect(parse(chat)).toBe('active');
  });
});

describe('orchestration', () => {
  it('waits for authentication', async () => {
    useAuthStore.setState({isAuthenticated: false});
    expect(await recover()).toBe('skipped');
    expect(apiCalls()).toBe(0);
  });

  it('leaves navigation alone without a session', async () => {
    expect(await recover()).toBe('none');
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(mockSockets).toHaveLength(0);
  });

  it('shares one request between concurrent triggers', async () => {
    serverSession = chat;
    await act(async () => {
      const all = Promise.all([
        recoverActiveSession('launch'),
        recoverActiveSession('foreground'),
        recoverActiveSession('reconnect'),
      ]);
      await jest.advanceTimersByTimeAsync(10);
      expect(await all).toEqual(['restored', 'restored', 'restored']);
    });
    expect(apiCalls()).toBe(1);
  });

  it('retries a failed request a bounded number of times', async () => {
    mockGraphql.mockRejectedValue(new Error('offline'));
    expect(await recover()).toBe('failed');
    await advance(60000);
    expect(apiCalls()).toBe(1 + RETRY_DELAYS_MS.length);
  });

  it('ignores a response that arrives after the session ended', async () => {
    serverSession = chat;
    await recover();
    let release: any;
    mockGraphql.mockImplementationOnce(() => new Promise(r => (release = r)));
    const p = recoverActiveSession('foreground');
    await advance();
    useChatStore.getState().setChatStatus('completed');
    useChatStore.getState().reset();
    release({getUserActiveChatCall: {success: true, data: chat}});
    expect(await p).toBe('skipped');
    expect(useChatStore.getState().chatStatus).toBe('idle');
  });

  it('ignores a response after logout', async () => {
    serverSession = chat;
    const p = recoverActiveSession('foreground');
    await Promise.resolve();
    await Promise.resolve();
    useAuthStore.setState({isAuthenticated: false});
    expect(await p).toBe('skipped');
    expect(useChatStore.getState().roomId).toBeNull();
  });

  it('recovers on launch and once per return from background', async () => {
    let listener: any;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _: any,
      l: any,
    ) => {
      listener = l;
      return {remove: () => {}};
    }) as any);
    await mount(() => useActiveSessionRecovery(true));
    await advance();
    expect(apiCalls()).toBe(1);
    listener('inactive');
    listener('active');
    await advance();
    expect(apiCalls()).toBe(1);
    listener('background');
    listener('active');
    listener('active');
    await advance();
    expect(apiCalls()).toBe(2);
  });
});

describe('chat recovery', () => {
  it('restores the same room, history, messaging and timer', async () => {
    serverSession = chat;
    history = [
      {
        msg_id: 'm1',
        sender: 'astrologer',
        message: 'hi',
        time: '2026-12-30T10:00:00Z',
      },
    ];
    expect(await recover('launch')).toBe('restored');

    const state = useChatStore.getState();
    expect(getActiveSession()).toEqual(chat);
    expect(state.roomId).toBe('room-chat');
    expect(state.shouldNavigateToChat).toBe(true);
    expect(state.userData).toBeTruthy();
    expect(state.timeLeft).toBe(720);
    expect(sent('joinChat')).toEqual([
      {
        event: 'joinChat',
        data: {
          room_id: 'room-chat',
          username: 'customer',
          joinpersonid: 'user-1',
        },
      },
    ]);
    expect(sent('chat_request')).toHaveLength(0);
    expect(mockGraphql.mock.calls.some(c => c[0] === 'CreateIntake')).toBe(
      false,
    );

    const screen = await mount(useChatScreen);
    await advance();
    expect(sent('joinChat')).toHaveLength(1);
    expect(mockGraphql).toHaveBeenCalledWith(
      'GetChatMessages',
      expect.any(String),
      {roomId: 'room-chat'},
    );
    const incoming = {
      room_id: 'room-chat',
      msg_id: 'm2',
      sender: 'astrologer',
      message: 'yo',
    };
    await act(async () => {
      sock().receive('receive_message', incoming);
      sock().receive('receive_message', incoming);
      screen.ref.current.sendMessage({text: 'hello'});
    });
    const real = () =>
      screen.ref.current.messages.filter(m => !m.id.startsWith('greeting'));
    expect(real().map(m => m.text)).toEqual(['hi', 'yo', 'hello']);
    expect(sent('send_message')[0].data).toMatchObject({
      room_id: 'room-chat',
      sender_id: 'user-1',
      received_id: 'astro-1',
    });

    // Unmount keeps the socket, the timer and the conversation.
    screen.unmount();
    sock().receive('receive_message', {
      ...incoming,
      msg_id: 'm3',
      message: 'missed',
    });
    await advance(5000);
    expect(useChatStore.getState().timeLeft).toBe(715);
    const again = await mount(useChatScreen);
    await advance();
    const texts = again.ref.current.messages.map(m => m.text);
    expect(texts).toEqual(
      expect.arrayContaining(['hi', 'yo', 'hello', 'missed']),
    );
    expect(texts.filter(t => t === 'hi')).toHaveLength(1);
    expect(again.ref.current.timeLeft).toBe(715);
    expect(sent('joinChat')).toHaveLength(1);
    expect(mockSockets).toHaveLength(1);
  });

  it('rejoins once after a reconnect and resyncs the timer', async () => {
    serverSession = chat;
    await act(async () => {
      startActiveSessionRecovery();
      await jest.advanceTimersByTimeAsync(10);
    });
    await mount(useChatScreen);
    serverSession = {...chat, remainingSeconds: 900};
    await act(async () => {
      sock().drop();
      sock().open();
      await jest.advanceTimersByTimeAsync(10);
    });
    expect(sent('joinChat')).toHaveLength(2);
    expect(useChatStore.getState().timeLeft).toBe(900);
    expect(sock().listenerCount('receive_message')).toBe(2);
  });

  it('joins when the socket connects late', async () => {
    serverSession = chat;
    mockAutoConnect = false;
    const p = recoverActiveSession('launch');
    await advance(9000);
    expect(await p).toBe('restored');
    expect(sent('joinChat')).toHaveLength(0);
    sock().open();
    expect(sent('joinChat')).toHaveLength(1);
  });

  it('ends the chat once at zero while the screen is unmounted', async () => {
    serverSession = {...chat, remainingSeconds: 3};
    await recover();
    await advance(6000);
    useChatStore.getState().syncChatTimerFromWallClock();
    expect(useChatStore.getState().chatStatus).toBe('completed');
    expect(sent('autodisconnect')).toEqual([
      {
        event: 'autodisconnect',
        data: {room_id: 'room-chat', astroid: 'astro-1', type: 'chat'},
      },
    ]);
    expect(sent('chatCompleted')).toEqual([
      {
        event: 'chatCompleted',
        data: {room_id: 'room-chat', astroId: 'astro-1', userId: 'user-1'},
      },
    ]);
  });

  it('reopens a chat screen the user left', async () => {
    serverSession = chat;
    await act(async () => {
      startActiveSessionRecovery();
      await jest.advanceTimersByTimeAsync(10);
    });
    useChatStore.getState().setShouldNavigateToChat(false);
    notifySessionScreenLeft('CHAT');
    await advance(SCREEN_LEFT_DELAY_MS + 10);
    expect(useChatStore.getState().shouldNavigateToChat).toBe(true);
  });

  it('does not restore an expired session', async () => {
    serverSession = {...chat, remainingSeconds: 0};
    expect(await recover()).toBe('expired');
    expect(useChatStore.getState().chatStatus).toBe('idle');
  });
});

describe('call recovery', () => {
  it('renegotiates the same call and waits for real connectivity', async () => {
    await mount(useCall);
    serverSession = call;
    expect(await recover('launch')).toBe('restored');
    expect(useCallStore.getState()).toMatchObject({
      roomId: 'room-call',
      callId: 'call-1',
      callDurationRemaining: 650,
    });
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(sent('join_call')).toEqual([
      {event: 'join_call', data: {roomId: 'room-call'}},
    ]);
    expect(sent('call_request')).toHaveLength(0);

    await act(async () => {
      sock().receive('peer_joined', {});
      sock().receive('peer_joined', {});
      await jest.advanceTimersByTimeAsync(PEER_JOINED_WAIT_MS);
    });
    expect(mockPeers).toHaveLength(1);
    expect(sent('offer')).toHaveLength(1);
    expect(sock().sent.map((m: any) => m.event)).toEqual([
      'join_call',
      'offer',
      'ice-candidate',
    ]);

    sock().receive('ice-candidate', {
      room_id: 'room-call',
      candidate: {candidate: 'c ufrag remote1', sdpMid: '0', sdpMLineIndex: 0},
    });
    // Real peers send valid candidates whose ufrag differs from the SDP.
    sock().receive('ice-candidate', {
      room_id: 'room-call',
      candidate: {candidate: 'c ufrag pooled', sdpMid: '0', sdpMLineIndex: 0},
    });
    await answer();
    expect(mockPeers[0].candidates).toHaveLength(2);
    expect(useCallStore.getState().status).toBe('waiting_connection');

    await act(async () => mockPeers[0].setIce('connected'));
    expect(useCallStore.getState().status).toBe('connected');
    await advance(1000);
    expect(console.log).toHaveBeenCalledWith(
      '[CALL_RECOVERY] MEDIA_CONNECTED',
      expect.objectContaining({roomId: 'room-call'}),
    );
  });

  it('keeps a healthy peer across foreground, remount and reconnect', async () => {
    const first = await mount(useCall);
    await connectCall();
    first.unmount();
    expect(callTimerService.isRunning()).toBe(true);
    await mount(useCall);
    serverSession = {...call, remainingSeconds: 600};
    expect(await recover()).toBe('synced');
    expect(useCallStore.getState().callDurationRemaining).toBe(600);
    await act(async () => {
      sock().drop();
      sock().open();
      await jest.advanceTimersByTimeAsync(10);
    });
    expect(mockPeers).toHaveLength(1);
    expect(sent('join_call')).toHaveLength(2);
    expect(sent('offer')).toHaveLength(1);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(sock().listenerCount('answer')).toBe(1);
  });

  it('replaces a failed peer with a fresh negotiation', async () => {
    await mount(useCall);
    await connectCall();
    await act(async () => {
      mockPeers[0].setIce('failed');
      await jest.advanceTimersByTimeAsync(PEER_JOINED_WAIT_MS);
    });
    expect(mockPeers).toHaveLength(2);
    expect(mockPeers[0].connectionState).toBe('closed');
    expect(sent('offer')).toHaveLength(2);
    expect(callTimerService.isRunning()).toBe(true);

    const candidate = (ufrag: string) =>
      sock().receive('ice-candidate', {
        room_id: 'room-call',
        candidate: {candidate: `c ufrag ${ufrag}`, sdpMid: '0', sdpMLineIndex: 0},
      });
    candidate('remote1');
    candidate('remote2');
    await answer('remote2');
    await act(async () => candidate('remote1'));
    expect(mockPeers[1].candidates.map((c: any) => c.candidate)).toEqual([
      'c ufrag remote2',
    ]);
  });

  it('reports failure without ending the call when no answer arrives', async () => {
    await mount(useCall);
    serverSession = call;
    await recover();
    await advance(
      (PEER_JOINED_WAIT_MS + ANSWER_TIMEOUT_MS) * MAX_NEGOTIATION_ATTEMPTS +
        100,
    );
    expect(sent('offer')).toHaveLength(MAX_NEGOTIATION_ATTEMPTS);
    expect(useCallStore.getState().recoveryStatus).toBe('failed');
    expect(sent('call_ended_by_user')).toHaveLength(0);
  });

  it('ends the call exactly once at zero', async () => {
    await mount(useCall);
    await mount(useCall);
    serverSession = {...call, remainingSeconds: 3};
    await recover();
    await advance(5000);
    expect(sent('call_ended_by_user')).toEqual([
      {
        event: 'call_ended_by_user',
        data: {room_id: 'room-call', astro_id: 'astro-1'},
      },
    ]);
    expect(useCallStore.getState().status).toBe('ended');
    expect(callTimerService.isRunning()).toBe(false);
    expect(await recover()).toBe('skipped');
  });

  it('cleans up when the astrologer ends the call', async () => {
    await mount(useCall);
    await connectCall();
    await act(async () => {
      sock().receive('call_ended_by_astrologer', {room_id: 'room-call'});
      await jest.advanceTimersByTimeAsync(10);
    });
    expect(useCallStore.getState().status).toBe('ended');
    expect(mockPeers[0].connectionState).toBe('closed');
  });

  it('adopts a call whose acceptance was missed', async () => {
    const hook = await mount(useCall);
    await socketService.ensureConnected();
    useCallStore.setState({roomId: 'room-call', status: 'calling'});
    await act(async () => {
      await hook.ref.current.startCall({
        callId: 'local',
        callerId: 'user-1',
        calleeId: 'astro-1',
        room_id: 'room-call',
        callerName: 'Guru',
      });
    });
    serverSession = call;
    const p = recoverActiveSession('foreground');
    await advance(ACCEPT_GRACE_MS + 10);
    expect(await p).toBe('restored');
    expect(sock().listenerCount('callAcceptedByAstrologer')).toBe(0);
  });

  it('leaves the normal outgoing flow unchanged', async () => {
    await socketService.ensureConnected();
    const hook = await mount(useCall);
    await act(async () => {
      await hook.ref.current.startCall({
        callId: 'local',
        callerId: 'user-1',
        calleeId: 'astro-1',
        room_id: 'room-call',
        callerName: 'Guru',
      });
      sock().receive('callAcceptedByAstrologer', {
        roomId: 'room-call',
        callTime: 300,
      });
      sock().receive('peer_joined', {});
      await jest.advanceTimersByTimeAsync(0);
    });
    await answer();
    expect(useCallStore.getState().status).toBe('waiting_connection');
    await act(async () => mockPeers[0].setIce('connected'));
    expect(useCallStore.getState().status).toBe('connected');
    serverSession = call;
    expect(await recover()).toBe('synced');
    expect(mockPeers).toHaveLength(1);
    expect(sent('join_call')).toHaveLength(1);
    expect(useCallStore.getState().callId).toBe('local');
  });
});
