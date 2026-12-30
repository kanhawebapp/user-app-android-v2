const mockPeers: any[] = [];
const mockEmit = jest.fn(() => true);

const mockTrack = (id: string) => ({
  id,
  kind: 'audio',
  enabled: true,
  muted: false,
  readyState: 'live',
  stop: jest.fn(),
  addEventListener: jest.fn(),
});
const mockStream = (track: any) => ({
  getTracks: () => [track],
  getAudioTracks: () => [track],
});

const SDP = [
  'v=0',
  'a=group:BUNDLE 0',
  'm=audio 9 UDP/TLS/RTP/SAVPF 111',
  'a=ice-ufrag:abcd',
  'a=ice-pwd:secretpwd',
  'a=fingerprint:sha-256 AA:BB',
  'a=setup:active',
  'a=mid:0',
  'a=sendrecv',
  'a=rtcp-mux',
  '',
].join('\r\n');

jest.mock('react-native-webrtc', () => ({
  mediaDevices: {
    getUserMedia: async () => mockStream(mockTrack('local')),
  },
  RTCSessionDescription: function (d: any) {
    return d;
  },
  RTCIceCandidate: function (c: any) {
    if (c.sdpMid == null || c.sdpMLineIndex == null) {
      throw new TypeError('missing mid');
    }
    return c;
  },
  RTCPeerConnection: function (config: any) {
    const pc: any = {
      config,
      iceGatheringState: 'new',
      iceConnectionState: 'new',
      connectionState: 'new',
      signalingState: 'stable',
      remoteDescription: null,
      stats: new Map(),
      added: [] as string[],
      getStats: async () => pc.stats,
      getSenders: () => [],
      getTransceivers: () => [],
      addTrack: jest.fn(),
      close: jest.fn(),
      createOffer: async () => ({type: 'offer', sdp: 'v=0'}),
      setLocalDescription: async () => {},
      setRemoteDescription: async (d: any) => {
        pc.remoteDescription = d;
        const track = mockTrack('remote');
        pc.ontrack({track, streams: [mockStream(track)]});
      },
      addIceCandidate: async (c: any) => {
        if (!pc.remoteDescription) {
          throw new Error('no remote description');
        }
        pc.added.push(c.candidate);
      },
    };
    mockPeers.push(pc);
    return pc;
  },
}));
jest.mock('react-native-incall-manager', () => ({
  __esModule: true,
  default: {
    start: jest.fn(),
    stop: jest.fn(),
    setSpeakerphoneOn: jest.fn(),
    setForceSpeakerphoneOn: jest.fn(),
    setMicrophoneMute: jest.fn(),
  },
}));
jest.mock('../src/services/socket/socket.service', () => ({
  socketService: {
    emit: (...args: any[]) => (mockEmit as any)(...args),
    clearRoomMembership: () => {},
  },
}));

import {webRTCService} from '../src/services/call/webrtc.service';
import {useCallStore} from '../src/services/call/call.store';
import {summarizeStats} from '../src/services/call/call.diagnostics';

const call = {callId: 'c1', callerId: 'u1', calleeId: 'a1', room_id: 'r1'};
const candidate = (n: number, type = 'host') => ({
  candidate: `candidate:${n} 1 udp 100 203.0.113.9 ${
    5000 + n
  } typ ${type} ufrag other`,
  sdpMid: '0',
  sdpMLineIndex: 0,
});
const answer = () =>
  webRTCService.handleAnswer({
    sdp: {type: 'answer', sdp: SDP} as any,
    room_id: 'r1',
  });
const stats = (packets: number) =>
  new Map<string, any>(
    [
      {id: 'T', type: 'transport', selectedCandidatePairId: 'P'},
      {
        id: 'P',
        type: 'candidate-pair',
        state: 'succeeded',
        nominated: true,
        localCandidateId: 'L',
        remoteCandidateId: 'R',
      },
      {id: 'L', type: 'local-candidate', candidateType: 'relay'},
      {id: 'R', type: 'remote-candidate', candidateType: 'srflx'},
      {
        id: 'I',
        type: 'inbound-rtp',
        kind: 'audio',
        packetsReceived: packets,
        bytesReceived: packets * 80,
      },
      {id: 'O', type: 'outbound-rtp', mediaType: 'audio', packetsSent: 0},
    ].map(s => [s.id, s]),
  );
const tick = async (ms = 300) => {
  jest.advanceTimersByTime(ms);
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
};
const setIce = async (pc: any, state: string) => {
  pc.iceConnectionState = state;
  pc.oniceconnectionstatechange();
  await tick(0);
};

let emitted: string[];
let logs: string[];
const start = async () => {
  webRTCService.setCallInfo(call);
  await webRTCService.handlePeerJoined(call as any);
  return mockPeers[mockPeers.length - 1];
};

beforeEach(() => {
  jest.useFakeTimers();
  mockPeers.length = 0;
  emitted = [];
  logs = [];
  useCallStore.getState().reset();
  webRTCService.setStateCallback(s => {
    emitted.push(s.status);
    useCallStore.setState({status: s.status});
  });
  jest.spyOn(console, 'log').mockImplementation((...a) => {
    logs.push(a.join(' '));
  });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  webRTCService.cleanup();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('stays unconnected while ICE is checking', async () => {
  const pc = await start();
  await answer();
  await setIce(pc, 'checking');
  await tick(10000);
  expect(emitted).toEqual([]);
  expect(useCallStore.getState().status).toBe('waiting_connection');
  expect(logs.some(l => l.includes('waiting_for_ice'))).toBe(true);
});

it('connects once after ICE is up and audio flows', async () => {
  const pc = await start();
  await answer();
  pc.stats = stats(0);
  await setIce(pc, 'connected');
  await tick();
  expect(emitted).toEqual([]);
  pc.stats = stats(5);
  await tick();
  await setIce(pc, 'completed');
  expect(emitted).toEqual(['connected']);
  expect(logs.find(l => l.includes('media_confirmed'))).toContain('"relay"');
});

it('waits for audio flow during recovery too', async () => {
  webRTCService.setCallInfo(call);
  const onMediaConnected = jest.fn();
  webRTCService.setRecoveryHandlers({
    onPeerJoined: jest.fn(),
    onAnswer: jest.fn(),
    onMediaConnected,
    onMediaLost: jest.fn(),
  });
  await webRTCService.prepareRecoveryAudio();
  await webRTCService.negotiateRecovery();
  const pc = mockPeers[0];
  await webRTCService.handleIceCandidate({
    candidate: candidate(1),
    room_id: 'r1',
  });
  await answer();
  expect(pc.added).toHaveLength(1);
  pc.stats = stats(0);
  await setIce(pc, 'connected');
  expect(onMediaConnected).not.toHaveBeenCalled();
  pc.stats = stats(5);
  await tick();
  expect(onMediaConnected).toHaveBeenCalledTimes(1);
});

it('does not connect after the call starts ending', async () => {
  const pc = await start();
  await answer();
  webRTCService.stopConnectionMonitor();
  pc.stats = stats(5);
  await setIce(pc, 'connected');
  await tick(5000);
  expect(emitted).toEqual([]);
});

it('falls back to ICE only when stats keep failing', async () => {
  const pc = await start();
  await answer();
  pc.getStats = async () => {
    throw new Error('unavailable');
  };
  await setIce(pc, 'connected');
  expect(emitted).toEqual([]);
  for (let i = 0; i < 10; i++) {
    await tick();
  }
  expect(emitted).toEqual(['connected']);
});

it('keeps early candidates in order until the answer arrives', async () => {
  webRTCService.setCallInfo(call);
  const list = [1, 2, 3].map(n => candidate(n));
  await webRTCService.handleIceCandidate({candidate: list[0], room_id: 'r1'});
  const pc = await start();
  await webRTCService.handleIceCandidate({
    candidate: {...list[1], sdpMLineIndex: null},
    room_id: undefined as any,
  });
  await answer();
  await webRTCService.handleIceCandidate({candidate: list[2], room_id: 'r1'});
  expect(pc.added).toEqual(list.map(c => c.candidate));
  expect(webRTCService.getRoomId()).toBe('r1');
});

it('ignores signaling that arrives after cleanup', async () => {
  await start();
  webRTCService.cleanup();
  await answer();
  await webRTCService.handleIceCandidate({
    candidate: candidate(9),
    room_id: 'r1',
  });
  const pc = await start();
  await answer();
  expect(pc.added).toEqual([]);
});

it('logs candidate types without secrets', async () => {
  const pc = await start();
  pc.onicecandidate({candidate: candidate(1, 'relay')});
  pc.iceGatheringState = 'complete';
  pc.onicegatheringstatechange();
  await answer();
  const all = logs.join('\n');
  expect(all).toContain('"type":"relay"');
  expect(all).not.toContain('secretpwd');
  expect(all).not.toContain('203.0.113.9');
  expect(all).not.toContain(pc.config.iceServers[1].credential);
});

it('summarizes the selected pair and audio counters', () => {
  const summary = summarizeStats(stats(3));
  expect(summary.selectedPair?.local?.type).toBe('relay');
  expect(summary.selectedPair?.remote?.type).toBe('srflx');
  expect(summary.inboundAudio).toMatchObject({packets: 3, bytes: 240});
});
