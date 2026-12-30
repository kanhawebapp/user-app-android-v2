import {
  MediaStream,
  RTCPeerConnection,
  RTCIceCandidate,
  RTCSessionDescription,
  mediaDevices,
} from 'react-native-webrtc';
import {
  CallState,
  CallConfig,
  DEFAULT_CALL_CONFIG,
  CallRequestData,
} from './call.types';
import {socketService} from '../socket/socket.service';
import {useCallStore} from './call.store';
import InCallManager from 'react-native-incall-manager';
import {logRecovery} from '../session/recovery.utils';
import {
  completeCandidate,
  describeCandidate,
  describeIceConfig,
  describeSdp,
  describeStates,
  describeTrack,
  getTurnHosts,
  logDiag,
  StatsSummary,
  summarizeStats,
} from './call.diagnostics';

const ICE_SERVERS = [
  {
    urls: 'stun:161.248.37.244:3478',
  },
  {
    urls: 'turn:161.248.37.244:3478?transport=udp',
    username: 'dhwaniastro',
    credential: '123456',
  },
];
const ICE_CONFIG: CallConfig = {
  iceServers: ICE_SERVERS,
  iceCandidatePoolSize: 10,
  bundlePolicy: 'max-bundle' as any,
  rtcpMuxPolicy: 'require' as any,
};

type IceCandidatePayload = {
  room_id: string | null;
  candidate: {
    candidate: string;
    sdpMid: string | null;
    sdpMLineIndex: number | null;
  };
};

type IceCandidate = IceCandidatePayload['candidate'];

export interface RtcSnapshot {
  hasPeer: boolean;
  connectionState: string | null;
  iceConnectionState: string | null;
  signalingState: string | null;
  localAudioLive: boolean;
  remoteAudioLive: boolean;
  /** Transport is up and both audio tracks are live. */
  connected: boolean;
  /** The peer is gone or can no longer carry audio. */
  lost: boolean;
}

export interface RecoveryHandlers {
  onPeerJoined: () => void;
  onAnswer: () => void;
  onMediaConnected: () => void;
  onMediaLost: () => void;
}

const MEDIA_CHECK_INTERVAL_MS = 1000;
const MEDIA_CHECK_ATTEMPTS = 10;
const MEDIA_POLL_MS = 250;
const CONNECTING_LOG_MS = 3000;
const CONNECTED_LOG_MS = 10000;
const CONNECTED_LOG_LIMIT = 6;
// Only used when getStats() itself keeps failing while ICE is connected.
const STATS_FAILURE_FALLBACK = 8;

const sdpUfrag = (sdp?: string | null): string | null =>
  /a=ice-ufrag:(\S+)/.exec(sdp || '')?.[1] ?? null;

const candidateUfrag = (candidate: any): string | null =>
  candidate?.usernameFragment ||
  /(?:^|\s)ufrag\s+(\S+)/.exec(String(candidate?.candidate ?? ''))?.[1] ||
  null;

const isAudioLive = (stream: MediaStream | null): boolean =>
  !!stream?.getAudioTracks().some(track => track.readyState !== 'ended');

class WebRTCService {
  private peerConnection: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private config: CallConfig = ICE_CONFIG;

  private onStateChange?: (state: CallState) => void;

  private callId: string | null = null;
  private callerId: string | null = null;
  private calleeId: string | null = null;
  private room_id: string | null = null;

  private pendingICECandidates: Array<{
    candidate: string;
    sdpMid: string | null;
    sdpMLineIndex: number | null;
  }> = [];
  private pendingAnswer: {
    sdp: RTCSessionDescription;
    room_id: string;
  } | null = null;

  private isSpeakerOn: boolean = true;
  private isAudioSessionStarted: boolean = false;
  private isPeerConnectionReady: boolean = false;
  private peerJoinedReceived: boolean = false;

  private recovery: RecoveryHandlers | null = null;
  private awaitingRecoveryAnswer = false;
  private heldLocalCandidates: IceCandidatePayload[] | null = null;
  private mediaCheckTimer: ReturnType<typeof setTimeout> | null = null;
  private localStreamRequest: Promise<MediaStream> | null = null;

  private remoteTrack: any = null;
  private monitorTimer: ReturnType<typeof setTimeout> | null = null;
  private monitorActive: boolean = false;
  private monitorBusy: boolean = false;
  private lastStatsLogAt: number = 0;
  private connectedLogs: number = 0;
  private statsFailures: number = 0;
  private localCandidateTypes: Record<string, number> = {};
  private seenRemoteCandidates = new Set<string>();
  private currentUfrags = new Set<string>();
  private retiredUfrags = new Set<string>();
  private localUfrag: string | null = null;
  private offerSent: boolean = false;

  // Callbacks for hooks
  private onRemoteStreamCallback?: (stream: MediaStream | null) => void;
  private onICECandidateCallback?: (candidate: RTCIceCandidate | null) => void;
  private onConnectionStateChangeCallback?: (state: string) => void;

  constructor(_config: CallConfig = DEFAULT_CALL_CONFIG) {
    this.config = ICE_CONFIG;
  }

  setConfig(config: CallConfig) {
    this.config = config;
  }

  setCallInfo(data: {
    callId: string;
    callerId: string;
    calleeId: string;
    room_id: string;
  }) {
    this.callId = data.callId;
    this.callerId = data.callerId;
    this.calleeId = data.calleeId;
    this.room_id = data.room_id;
    console.log('[WebRTC] setCallInfo - room_id:', this.room_id);
  }

  setStateCallback(callback: (state: CallState) => void) {
    this.onStateChange = callback;
  }

  ensureStateCallback(callback: (state: CallState) => void) {
    if (!this.onStateChange) {
      this.onStateChange = callback;
    }
  }

  handleRemoteStream(callback: (stream: MediaStream | null) => void): void {
    this.onRemoteStreamCallback = callback;
  }

  handleICECandidate(
    callback: (candidate: RTCIceCandidate | null) => void,
  ): void {
    this.onICECandidateCallback = callback;
  }

  handleConnectionStateChange(callback: (state: string) => void): void {
    this.onConnectionStateChangeCallback = callback;
  }

  getCallId(): string | null {
    return this.callId;
  }

  getRoomId(): string | null {
    // Kept method name for callers, but internal storage is room_id.
    return this.room_id;
  }

  getCallerId(): string | null {
    return this.callerId;
  }

  getCalleeId(): string | null {
    return this.calleeId;
  }

  getLocalMediaStream(): MediaStream | null {
    return this.localStream;
  }

  getRemoteMediaStream(): MediaStream | null {
    return this.remoteStream;
  }

  private _ensurePeerConnection(): RTCPeerConnection {
    if (this.peerConnection) {
      return this.peerConnection;
    }
    console.log('[WebRTC] _ensurePeerConnection: creating new PC');
    const pc = this._createPeerConnection();
    return pc;
  }

  private async _readStats(
    pc: RTCPeerConnection,
  ): Promise<StatsSummary | null> {
    try {
      return summarizeStats(await pc.getStats());
    } catch (e) {
      console.warn('[WebRTC] Failed to get stats:', e);
      return null;
    }
  }

  private _logStats(
    pc: RTCPeerConnection,
    reason: string,
    stats: StatsSummary | null,
  ) {
    this.lastStatsLogAt = Date.now();
    logDiag('stats', {
      reason,
      room_id: this.room_id,
      recovering: !!this.recovery,
      ...describeStates(pc),
      queuedCandidates: this.pendingICECandidates.length,
      tracks: {
        local: describeTrack(this.localStream?.getAudioTracks()[0]),
        remote: describeTrack(this.remoteTrack),
      },
      ...stats,
    });
  }

  private async _logStatsNow(pc: RTCPeerConnection, reason: string) {
    const stats = await this._readStats(pc);
    if (this.peerConnection === pc) {
      this._logStats(pc, reason, stats);
    }
  }

  private _isIceConnected(pc: RTCPeerConnection): boolean {
    if (this.recovery) {
      return this.getSnapshot().connected;
    }
    return (
      (pc.iceConnectionState === 'connected' ||
        pc.iceConnectionState === 'completed') &&
      !['failed', 'closed', 'disconnected'].includes(pc.connectionState)
    );
  }

  private _startMonitor(pc: RTCPeerConnection) {
    if (this.monitorActive || this.peerConnection !== pc) {
      return;
    }
    this.monitorActive = true;
    this._scheduleMonitor(pc);
  }

  private _scheduleMonitor(pc: RTCPeerConnection) {
    if (!this.monitorActive || this.peerConnection !== pc) {
      return;
    }
    if (this.monitorTimer) {
      clearTimeout(this.monitorTimer);
      this.monitorTimer = null;
    }
    let delay = CONNECTING_LOG_MS;
    if (this.hasEmittedConnected) {
      if (this.connectedLogs >= CONNECTED_LOG_LIMIT) {
        return;
      }
      delay = CONNECTED_LOG_MS;
    } else if (this._isIceConnected(pc)) {
      delay = MEDIA_POLL_MS;
    }
    this.monitorTimer = setTimeout(() => {
      this.monitorTimer = null;
      this._checkConnection(pc);
    }, delay);
  }

  /** Stops connection checks, e.g. as soon as the call starts ending. */
  stopConnectionMonitor() {
    this.monitorActive = false;
    if (this.monitorTimer) {
      clearTimeout(this.monitorTimer);
      this.monitorTimer = null;
    }
  }

  /** Marks the call connected once ICE is up and audio RTP is flowing. */
  private async _checkConnection(pc: RTCPeerConnection): Promise<void> {
    if (!this.monitorActive || this.monitorBusy || this.peerConnection !== pc) {
      return;
    }
    this.monitorBusy = true;
    const stats = await this._readStats(pc);
    if (this.peerConnection !== pc) {
      return;
    }
    this.monitorBusy = false;
    if (!this.monitorActive) {
      return;
    }

    const iceUp = this._isIceConnected(pc);
    this.statsFailures = iceUp && !stats ? this.statsFailures + 1 : 0;
    // Either direction proves the media path works, even if one side is
    // not sending audio yet.
    const mediaFlowing =
      !!stats &&
      (stats.inboundAudio.packets > 0 ||
        stats.inboundAudio.bytes > 0 ||
        stats.outboundAudio.packets > 0 ||
        stats.outboundAudio.bytes > 0);
    const statsUnavailable = this.statsFailures >= STATS_FAILURE_FALLBACK;

    if (
      !this.hasEmittedConnected &&
      this.remoteTrack &&
      iceUp &&
      (mediaFlowing || statsUnavailable)
    ) {
      // Only emit 'connected' once to prevent duplicate timer creation
      this.hasEmittedConnected = true;
      this._logStats(
        pc,
        mediaFlowing ? 'media_confirmed' : 'stats_unavailable_fallback',
        stats,
      );
      if (this.recovery) {
        this._emitRecoveryConnected();
      } else {
        this.emitState('connected');
      }
    } else if (this.hasEmittedConnected) {
      this.connectedLogs++;
      this._logStats(pc, 'in_call', stats);
    } else if (Date.now() - this.lastStatsLogAt >= CONNECTING_LOG_MS) {
      this._logStats(
        pc,
        iceUp ? 'waiting_for_media' : 'waiting_for_ice',
        stats,
      );
    }
    this._scheduleMonitor(pc);
  }

  private _onTransportChange(
    pc: RTCPeerConnection,
    source: string,
    state: string,
  ) {
    if (this.peerConnection !== pc) {
      return;
    }
    const reason = `${source}:${state}`;
    logDiag('state', {reason, ...describeStates(pc)});
    if (this._isIceConnected(pc) && !this.hasEmittedConnected) {
      this._checkConnection(pc);
    } else if (
      ['disconnected', 'failed'].includes(state) ||
      (this.hasEmittedConnected &&
        source === 'ice' &&
        ['connected', 'completed'].includes(state))
    ) {
      this._logStatsNow(pc, reason);
    }
  }

  private _watchRemoteTrack(pc: RTCPeerConnection, track: any) {
    if (this.peerConnection !== pc) {
      return;
    }
    // ontrack fires as soon as the answer is applied, before any media
    // flows. 'connected' is emitted by _checkConnection.
    this.remoteTrack = track;
    ['mute', 'unmute', 'ended'].forEach(name => {
      track.addEventListener?.(name, () => {
        if (this.peerConnection === pc) {
          logDiag('remote_track', {event: name, ...describeTrack(track)});
        }
      });
    });
    logDiag('remote_track', {
      event: 'track',
      ...describeTrack(track),
      ...describeStates(pc),
    });
    this._startMonitor(pc);
  }

  private _markAwaitingConnection(pc: RTCPeerConnection) {
    if (this.peerConnection !== pc) {
      return;
    }
    const {status} = useCallStore.getState();
    if (
      !this.hasEmittedConnected &&
      ['connecting', 'creating_offer', 'waiting_answer'].includes(status)
    ) {
      useCallStore.setState({status: 'waiting_connection'});
    }
    this._startMonitor(pc);
    this._checkConnection(pc);
  }

  private _onOfferSent(offer: any, room_id: string | null, sent: boolean) {
    this.offerSent = true;
    this.localUfrag = sdpUfrag(offer?.sdp);
    logDiag('offer_sent', {room_id, sent, ...describeSdp(offer)});
  }

  /** Returns false when the event arrived with no call in progress. */
  private _acceptSignal(event: string, room_id: string): boolean {
    if (!this.callId && !this.peerConnection) {
      logDiag('signal_ignored', {event, reason: 'no_active_call', room_id});
      return false;
    }
    if (!room_id || (this.room_id && String(room_id) !== this.room_id)) {
      logDiag('room_mismatch', {event, expected: this.room_id, room_id});
    }
    if (room_id) {
      this.room_id = room_id;
    }
    return true;
  }

  private _logRemoteCandidate(candidate: any, room_id: string) {
    const key = String(candidate?.candidate ?? '');
    logDiag('remote_candidate', {
      ...describeCandidate(candidate, getTurnHosts(this.config)),
      room_id,
      queued: !this.peerConnection?.remoteDescription,
      duplicate: this.seenRemoteCandidates.has(key),
    });
    this.seenRemoteCandidates.add(key);
  }

  private async _addRemoteCandidate(pc: RTCPeerConnection, candidate: any) {
    const details = describeCandidate(candidate);
    const remoteSdp = pc.remoteDescription?.sdp;
    const candidateId = candidateUfrag(candidate);
    const remoteId = sdpUfrag(remoteSdp);
    const ufragMatches =
      candidateId && remoteId ? candidateId === remoteId : null;
    try {
      await pc.addIceCandidate(
        new RTCIceCandidate(completeCandidate(candidate, remoteSdp)),
      );
      [candidateId, remoteId].forEach(id => id && this.currentUfrags.add(id));
      logDiag('remote_candidate_added', {...details, ufragMatches});
    } catch (error: any) {
      logDiag('remote_candidate_failed', {
        ...details,
        ufragMatches,
        error: error?.message || String(error),
      });
      throw error;
    }
  }

  async addICECandidate(candidate: any): Promise<void> {
    try {
      const pc = this.peerConnection;
      if (!pc) {
        console.log('[WebRTC] No PeerConnection — queuing ICE candidate');
        this.pendingICECandidates.push(candidate);
        return;
      }

      if (pc.remoteDescription) {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
        console.log('[WebRTC] ICE candidate added immediately');
      } else {
        this.pendingICECandidates.push(candidate);
        console.log(
          '[WebRTC] No remoteDescription yet — queuing ICE candidate. Queue size:',
          this.pendingICECandidates.length,
        );
      }
    } catch (error) {
      console.error('[WebRTC] Failed to add ICE candidate:', error);
    }
  }

  private async _flushICECandidates(): Promise<void> {
    const pc = this.peerConnection;
    // Candidates cannot be applied before the remote description; keep them.
    if (!pc?.remoteDescription || this.pendingICECandidates.length === 0) {
      return;
    }
    console.log(
      '[WebRTC] Flushing',
      this.pendingICECandidates.length,
      'queued ICE candidates',
    );

    const queue = [...this.pendingICECandidates];
    this.pendingICECandidates = [];

    for (const candidate of queue) {
      if (this.peerConnection !== pc) {
        return;
      }
      try {
        await this._addRemoteCandidate(pc, candidate);
        console.log('[WebRTC] Queued ICE candidate flushed successfully');
      } catch (error) {
        console.error('[WebRTC] Failed to flush ICE candidate:', error);
      }
    }
  }

  private _flushPendingAnswer(): void {
    if (!this.pendingAnswer) {
      return;
    }

    const {sdp, room_id} = this.pendingAnswer;
    this.pendingAnswer = null;

    console.log('[WebRTC] Flushing queued answer — room_id:', room_id);

    void this.handleAnswer({sdp, room_id});
  }

  emitState(
    status: CallState['status'],
    partial: Partial<Omit<CallState, 'status'>> = {},
  ) {
    const audioTrack = this.localStream?.getAudioTracks()[0];
    const isMuted = audioTrack ? !audioTrack.enabled : false;

    console.log(`[WebRTC] connected emitted: ${status}`);

    this.onStateChange?.({
      callId: this.callId,
      callerId: this.callerId,
      calleeId: this.calleeId,
      roomId: this.room_id || null,
      participant: partial.participant || null,
      status,
      localStream: this.localStream,
      remoteStream: this.remoteStream,
      isMuted,
      isSpeakerOn: this.isSpeakerOn,
      callDuration: 0,
      callDurationRemaining: useCallStore.getState().callDurationRemaining,
      error: partial.error || null,
    });
  }

  async requestPermissions(): Promise<boolean> {
    try {
      await mediaDevices.getUserMedia({
        // audio: {
        //   echoCancellation: true,
        //   noiseSuppression: true,
        //   autoGainControl: true,
        //   channelCount: 1,
        //   sampleRate: 48000,
        //   sampleSize: 16,
        // },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      return true;
    } catch (error) {
      console.error('[WebRTC] Permission error:', error);
      this.emitState('ended', {error: 'Microphone permission denied'});
      return false;
    }
  }

  async getLocalStream(): Promise<MediaStream> {
    if (this.localStream) {
      console.log('[WebRTC] Local stream already exists, reusing it');
      return this.localStream;
    }

    console.log('[WebRTC] Requesting getUserMedia (audio-only)');

    const stream = await mediaDevices.getUserMedia({
      // audio: {
      //   echoCancellation: true,
      //   noiseSuppression: true,
      //   autoGainControl: true,
      //   channelCount: 1,
      //   sampleRate: 48000,
      //   sampleSize: 16,
      // },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });

    stream.getAudioTracks().forEach(track => {
      track.enabled = true;
      console.log('[WebRTC] Local audio track:', {
        enabled: track.enabled,
        readyState: track.readyState,
        muted: track.muted,
        id: track.id,
      });
    });

    this.localStream = stream;

    if (this.peerConnection) {
      this._addTracksToPeerConnection(stream);
    } else {
      console.log(
        '[WebRTC] No peerConnection yet — tracks will be added when PC is created',
      );
    }

    return stream;
  }

  private _addTracksToPeerConnection(stream: MediaStream): void {
    if (!this.peerConnection) {
      console.log('[WebRTC] No peer connection — cannot add tracks');
      return;
    }

    const existingSenders = this.peerConnection.getSenders();

    stream.getTracks().forEach(track => {
      const alreadyAdded = existingSenders.find(
        sender => sender.track?.id === track.id,
      );

      if (alreadyAdded) {
        console.log(
          '[WebRTC] Track already added to sender, skipping:',
          track.kind,
        );
        return;
      }

      console.log('[WebRTC] Adding local track to PC:', track.kind);
      this.peerConnection!.addTrack(track, stream);
    });

    this._logTransceivers();
  }

  private _logTransceivers(): void {
    if (!this.peerConnection) {
      return;
    }
    const transceivers = this.peerConnection.getTransceivers();
    console.log('[WebRTC] Transceivers:', transceivers.length);
  }

  private hasEmittedConnected: boolean = false;

  private _createPeerConnection(): RTCPeerConnection {
    if (this.peerConnection) {
      console.log('[WebRTC] PC already exists — returning existing');
      return this.peerConnection;
    }

    // Reset connected emission flag for new peer connection
    this.hasEmittedConnected = false;
    this.stopConnectionMonitor();
    this.remoteTrack = null;
    this.monitorBusy = false;
    this.lastStatsLogAt = 0;
    this.connectedLogs = 0;
    this.statsFailures = 0;
    this.localCandidateTypes = {};
    this.seenRemoteCandidates.clear();
    this.currentUfrags.forEach(id => this.retiredUfrags.add(id));
    this.currentUfrags.clear();
    this.localUfrag = null;
    this.offerSent = false;

    console.log('[WebRTC] Creating new PeerConnection');
    logDiag('ice_config', describeIceConfig(this.config));
    const turnHosts = getTurnHosts(this.config);
    const pc = new RTCPeerConnection(this.config);

    (pc as any).onicecandidate = (event: any) => {
      if (this.recovery && this.peerConnection !== pc) {
        return;
      }
      if (!event.candidate) {
        console.log('[WebRTC] ICE gathering complete (null candidate)');
        return;
      }

      if (this.onICECandidateCallback) {
        this.onICECandidateCallback(event.candidate);
      }

      const details = describeCandidate(event.candidate, turnHosts);
      this.localCandidateTypes[details.type] =
        (this.localCandidateTypes[details.type] || 0) + 1;

      if (!this.callId) {
        logDiag('local_candidate_dropped', {...details, reason: 'no_call_id'});
        return;
      }

      const candidate = {
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
      };

      const icePayload: IceCandidatePayload = {
        room_id: this.room_id,
        candidate,
      };

      const candidateId = candidateUfrag(candidate);
      const localId = this.localUfrag || sdpUfrag(pc.localDescription?.sdp);
      const info = {
        ...details,
        room_id: icePayload.room_id,
        ufragMatches: candidateId && localId ? candidateId === localId : null,
      };

      if (this.heldLocalCandidates) {
        this.heldLocalCandidates.push(icePayload);
        logDiag('local_candidate', {...info, held: true});
        return;
      }

      console.log('[SIGNALING]', 'ice-candidate', icePayload.room_id);
      const sent = socketService.emit('ice-candidate', icePayload);
      logDiag('local_candidate', {...info, sent, beforeOffer: !this.offerSent});
    };

    (pc as any).onicegatheringstatechange = () => {
      if (this.peerConnection !== pc) {
        return;
      }
      logDiag('state', {
        reason: 'ice_gathering',
        ...describeStates(pc),
        localCandidates: this.localCandidateTypes,
      });
      if (
        pc.iceGatheringState === 'complete' &&
        turnHosts.length > 0 &&
        !this.localCandidateTypes.relay
      ) {
        logDiag('no_local_relay_candidate', {turnHosts});
      }
    };

    (pc as any).onsignalingstatechange = () => {
      if (this.peerConnection === pc) {
        logDiag('state', {reason: 'signaling', ...describeStates(pc)});
      }
    };

    (pc as any).ontrack = (event: any) => {
      if (this.recovery) {
        if (this.peerConnection !== pc) {
          return;
        }
        const stream: MediaStream =
          event.streams?.[0] || new MediaStream([event.track]);
        this.remoteStream = stream;
        stream.getAudioTracks().forEach(track => {
          track.enabled = true;
        });
        this._ensureSpeakerphone();
        this.onRemoteStreamCallback?.(stream);
        this._watchRemoteTrack(pc, event.track);
        // ontrack fires as soon as the answer is applied; wait for transport.
        this._syncRecoveryMedia();
        return;
      }

      console.log('[WebRTC] ontrack fired:', {
        kind: event.track.kind,
        streams: event.streams?.length || 0,
      });

      if (event.streams && event.streams[0]) {
        const stream = event.streams[0];
        this.remoteStream = stream;

        stream.getAudioTracks().forEach((track: any) => {
          track.enabled = true;
          console.log('[WebRTC] Remote audio track enabled:', {
            enabled: track.enabled,
            muted: track.muted,
            readyState: track.readyState,
            id: track.id,
          });
        });

        this._ensureSpeakerphone();

        if (this.onRemoteStreamCallback) {
          this.onRemoteStreamCallback(stream);
        }
      }

      this._watchRemoteTrack(pc, event.track);
    };

    (pc as any).oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      console.log('[WebRTC] ICE connection state:', state);
      this._onTransportChange(pc, 'ice', state);

      if (this.recovery) {
        if (this.peerConnection !== pc) {
          return;
        }
        if (state === 'connected' || state === 'completed') {
          logRecovery('CALL_RECOVERY', 'ICE_CONNECTED', {
            roomId: this.room_id,
            callId: this.callId,
            iceConnectionState: state,
          });
          this._ensureSpeakerphone();
        }
        this._syncRecoveryMedia();
        return;
      }

      if (state === 'connected' || state === 'completed') {
        this._ensureSpeakerphone();
      }
    };

    (pc as any).onconnectionstatechange = () => {
      const state = pc.connectionState;
      console.log('[WebRTC] Connection state:', state);
      this._onTransportChange(pc, 'connection', state);

      if (this.recovery) {
        if (this.peerConnection === pc) {
          this.onConnectionStateChangeCallback?.(state);
          this._syncRecoveryMedia();
        }
        return;
      }

      if (this.onConnectionStateChangeCallback) {
        this.onConnectionStateChangeCallback(state);
      }

      if (state === 'failed') {
        // Do not reconnect / destroy PC during any intermediate call state.
        // The current offer flow (creating_offer / waiting_answer / connecting)
        // must preserve the active peerConnection until the remote answer arrives
        // or the call is explicitly ended / times out.
        const currentStatus = useCallStore.getState().status;
        const inIntermediateState = [
          'creating_offer',
          'waiting_answer',
          'connecting',
        ].includes(currentStatus);
        if (inIntermediateState) {
          console.log(
            '[WebRTC] Connection failed during intermediate state "%s" — skipping _attemptReconnect, keeping active PC',
            currentStatus,
          );
        } else {
          this._attemptReconnect();
        }
        console.log('[WebRTC] Connection failed');
      }
    };

    this.peerConnection = pc;
    this.isPeerConnectionReady = true;

    if (this.localStream) {
      this._addTracksToPeerConnection(this.localStream);
    }

    this._startMonitor(pc);
    this._flushPendingAnswer();

    return pc;
  }

  createPeerConnection(): RTCPeerConnection {
    if (this.peerConnection) {
      return this.peerConnection;
    }
    return this._createPeerConnection();
  }

  private _ensureSpeakerphone(): void {
    try {
      InCallManager.setSpeakerphoneOn(this.isSpeakerOn);
    } catch (error) {
      console.error(error);
    }
  }

  // private _ensureSpeakerphone(): void {
  //   try {
  //     InCallManager.setSpeakerphoneOn(this.isSpeakerOn);
  //     InCallManager.setForceSpeakerphoneOn(this.isSpeakerOn);
  //     console.log('[InCallManager] Speakerphone ensured:', this.isSpeakerOn);
  //   } catch (error) {
  //     console.error('[InCallManager] setSpeakerphoneOn error:', error);
  //   }
  // }

  private async _startAudioSession(): Promise<void> {
    if (this.isAudioSessionStarted) {
      console.log('[InCallManager] Audio session already started');
      return;
    }

    if (!this.localStream) {
      console.warn(
        '[InCallManager] WARNING: No local stream — audio session start deferred',
      );
      return;
    }

    try {
      // InCallManager.start({media: 'audio'});
      // InCallManager.setForceSpeakerphoneOn(true);
      // InCallManager.setSpeakerphoneOn(true);
      // InCallManager.setMicrophoneMute(false);
      // InCallManager.setSpeakerphoneOn(true);
      InCallManager.start({
        media: 'audio',
      });

      InCallManager.setSpeakerphoneOn(true);
      InCallManager.setMicrophoneMute(false);

      this.isSpeakerOn = true;
      this.isAudioSessionStarted = true;
      console.log('[InCallManager] Audio session started');
    } catch (error) {
      console.error('[InCallManager] startAudioSession error:', error);
    }
  }

  async startCallAsCaller(request: CallRequestData): Promise<void> {
    try {
      this.callId = request.callId;
      this.callerId = request.callerId;
      this.calleeId = request.calleeId;
      this.room_id = request.room_id;

      if (!this.peerConnection) {
        this._createPeerConnection();
      }

      await this.getLocalStream();
      await this._startAudioSession();

      useCallStore.setState({
        status: 'calling',
        localStream: this.localStream,
      });
    } catch (error: any) {
      this.cleanup();
      this.emitState('ended', {
        error: error.message || 'Failed to initialize call',
      });
      throw error;
    }
  }

  async acceptCall(request: CallRequestData): Promise<void> {
    try {
      this.callId = request.callId;
      this.callerId = request.callerId;
      this.calleeId = request.calleeId;
      this.room_id = request.room_id;

      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        throw new Error('Microphone permission denied');
      }

      this._createPeerConnection();
      await this.getLocalStream();
      await this._startAudioSession();

      console.log('[WebRTC] acceptCall: sending webrtc_call_accepted');
      socketService.emit('webrtc_call_accepted', {
        callId: this.callId,
        calleeId: this.calleeId,
      } as any);

      useCallStore.setState({
        status: 'connecting',
        localStream: this.localStream,
        participant: {
          id: request.callerId,
          name: request.callerName,
          image: request.callerImage,
        },
      });
    } catch (error: any) {
      this.cleanup();
      socketService.emit('webrtc_call_rejected', {
        callId: this.callId,
      } as any);
      this.emitState('ended', {
        error: error.message || 'Failed to accept call',
      });
    }
  }

  private async _createAndSendOffer(): Promise<void> {
    useCallStore.setState({status: 'creating_offer'});

    // const offer = await this.peerConnection!.createOffer({
    //   offerToReceiveAudio: true,
    //   offerToReceiveVideo: false,
    //   voiceActivityDetection: true,
    // });
    const offer = await this.peerConnection!.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: false,
      voiceActivityDetection: false,
    });

    await this.peerConnection!.setLocalDescription(offer);

    const offerPayload = {
      room_id: this.room_id,
      offer: {
        type: offer.type,
        sdp: offer.sdp,
      },
    };

    console.log(
      '[SIGNALING]',
      'offer',
      offerPayload.room_id,
      'type',
      offer.type,
    );

    const sent = socketService.emit('offer', offerPayload);
    this._onOfferSent(offer, offerPayload.room_id, sent);

    useCallStore.setState({status: 'waiting_answer'});
  }

  async handlePeerJoined(request: CallRequestData): Promise<void> {
    try {
      // Deduplicate: ignore duplicate peer_joined if we already handled one.
      if (this.peerJoinedReceived) {
        console.log(
          '[WebRTC] peer_joined already received — skipping duplicate',
        );
        return;
      }
      this.peerJoinedReceived = true;

      // role is determined by callerId stored in this service
      // const isCaller = true;
      const isCaller = request.callerId === this.callerId;

      if (isCaller) {
        if (!this.peerConnection) {
          this._createPeerConnection();
        }
        if (!this.localStream) {
          await this.getLocalStream();
        }
        await this._createAndSendOffer();
      } else {
        if (!this.peerConnection) {
          this._createPeerConnection();
        }
        if (!this.localStream) {
          await this.getLocalStream();
        }
        // callee waits for offer
      }
    } catch (error: any) {
      this.cleanup();
      this.emitState('ended', {
        error: error.message || 'Failed to handle peer_joined',
      });
    }
  }

  async handleOffer({
    sdp,
    callId,
    callerId,
  }: {
    sdp: RTCSessionDescription;
    callId: string;
    callerId: string;
  }) {
    try {
      this.callId = callId;
      this.callerId = callerId;

      const pc = this._ensurePeerConnection();

      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await this._flushICECandidates();

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      const answerPayload = {
        room_id: this.room_id,
        answer: {
          type: answer.type,
          sdp: answer.sdp,
        },
      };

      console.log(
        '[SIGNALING]',
        'answer',
        answerPayload.room_id,
        'type',
        answer.type,
      );

      socketService.emit('answer', answerPayload);
      this.offerSent = true;

      useCallStore.setState({status: 'waiting_connection'});
      this._markAwaitingConnection(pc);
    } catch (error: any) {
      this.emitState('ended', {
        error: error.message || 'Failed to handle offer',
      });
    }
  }

  async handleAnswer({
    sdp,
    room_id,
  }: {
    sdp: RTCSessionDescription;
    room_id: string;
  }) {
    if (this.recovery) {
      await this._handleRecoveryAnswer(sdp, room_id);
      return;
    }
    try {
      if (!this._acceptSignal('answer', room_id)) {
        return;
      }
      logDiag('answer_received', {
        room_id,
        ...describeSdp(sdp),
        ...describeStates(this.peerConnection),
      });

      if (!this.peerConnection) {
        console.warn(
          '[WebRTC] handleAnswer: peerConnection is null — queuing answer',
        );
        this.pendingAnswer = {sdp, room_id};
        return;
      }

      const pc = this.peerConnection;
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      logDiag('answer_applied', {room_id, ...describeStates(pc)});
      const ufrag = sdpUfrag(sdp?.sdp);
      if (ufrag && this.peerConnection === pc) {
        this.currentUfrags.add(ufrag);
      }

      await this._flushICECandidates();
      this._markAwaitingConnection(pc);
    } catch (error: any) {
      console.log('[WebRTC] handleAnswer ERROR:', error);
      logDiag('answer_failed', {
        room_id,
        error: error?.message || String(error),
        ...describeStates(this.peerConnection),
      });
    }
  }

  async handleIceCandidate({
    candidate,
    room_id,
  }: {
    candidate: {
      candidate: string;
      sdpMid: string | null;
      sdpMLineIndex: number | null;
    };
    room_id: string;
  }) {
    if (this.recovery) {
      await this._handleRecoveryCandidate(candidate, room_id);
      return;
    }
    try {
      if (!this._acceptSignal('ice-candidate', room_id)) {
        return;
      }
      this._logRemoteCandidate(candidate, room_id);

      if (!this.peerConnection) {
        this.pendingICECandidates.push(candidate);
        return;
      }

      if (!this.peerConnection.remoteDescription) {
        this.pendingICECandidates.push(candidate);
        return;
      }

      await this._addRemoteCandidate(this.peerConnection, candidate);
    } catch (error: any) {
      console.error('[WebRTC] Add ICE candidate error:', error);
    }
  }

  toggleMute(): boolean {
    console.log('[WebRTC] toggleMute called');
    if (!this.localStream) {
      return false;
    }
    const audioTrack = this.localStream.getAudioTracks()[0];
    if (!audioTrack) {
      return false;
    }

    const wasEnabled = audioTrack.enabled;
    audioTrack.enabled = !wasEnabled;
    InCallManager.setMicrophoneMute(wasEnabled);
    // isMuted is the inverse of track.enabled, not the new enabled value
    const isMuted = !audioTrack.enabled;
    console.log('[WebRTC] toggleMute updated isMuted to:', isMuted);
    // Only update isMuted in store - do NOT change status
    useCallStore.setState({isMuted});
    return isMuted;
  }

  toggleSpeaker(speakerOn: boolean): boolean {
    this.isSpeakerOn = speakerOn;
    InCallManager.setSpeakerphoneOn(speakerOn);
    InCallManager.setForceSpeakerphoneOn(speakerOn);
    return speakerOn;
  }

  async startAudioSession(): Promise<void> {
    await this._startAudioSession();
  }

  private async _attemptReconnect(): Promise<void> {
    try {
      if (this.peerConnection) {
        this.peerConnection.close();
        this.peerConnection = null;
        this.isPeerConnectionReady = false;
      }

      this.pendingICECandidates = [];
      this._createPeerConnection();

      if (this.localStream) {
        this._addTracksToPeerConnection(this.localStream);
      }

      if (this.callerId && this.room_id) {
        await this._createAndSendOffer();
      }
    } catch (error) {
      console.error('[WebRTC] _attemptReconnect failed:', error);
    }
  }

  async reconnect(): Promise<void> {
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
      this.isPeerConnectionReady = false;
    }

    this.pendingICECandidates = [];
    await this.getLocalStream();
    this._createPeerConnection();
  }

  // ── Recovery of an already accepted call ────────────────────────────────

  getSnapshot(): RtcSnapshot {
    const pc = this.peerConnection as any;
    const connectionState: string | null = pc?.connectionState ?? null;
    const iceConnectionState: string | null = pc?.iceConnectionState ?? null;
    const states = [connectionState, iceConnectionState];
    const lost =
      !pc || states.some(state => state === 'failed' || state === 'closed');
    const transportUp =
      !lost &&
      !states.includes('disconnected') &&
      (connectionState === 'connected' ||
        iceConnectionState === 'connected' ||
        iceConnectionState === 'completed');
    const localAudioLive = isAudioLive(this.localStream);
    const remoteAudioLive = isAudioLive(this.remoteStream);
    return {
      hasPeer: !!pc,
      connectionState,
      iceConnectionState,
      signalingState: pc?.signalingState ?? null,
      localAudioLive,
      remoteAudioLive,
      connected: transportUp && localAudioLive && remoteAudioLive,
      lost,
    };
  }

  isRecovering(): boolean {
    return !!this.recovery;
  }

  /** True once this process has negotiated media for the current call. */
  hasNegotiated(): boolean {
    return this.peerJoinedReceived;
  }

  setRecoveryHandlers(handlers: RecoveryHandlers | null) {
    this.recovery = handlers;
    if (handlers && this.getSnapshot().connected) {
      this.hasEmittedConnected = true;
    }
  }

  handleRecoveryPeerJoined() {
    this.recovery?.onPeerJoined();
  }

  /** Re-applies mute and speaker settings to a surviving connection. */
  restoreAudioSettings() {
    try {
      const {isMuted, isSpeakerOn} = useCallStore.getState();
      this.localStream?.getAudioTracks().forEach(track => {
        track.enabled = !isMuted;
      });
      this.remoteStream?.getAudioTracks().forEach(track => {
        track.enabled = true;
      });
      InCallManager.setMicrophoneMute(isMuted);
      this.toggleSpeaker(isSpeakerOn);
    } catch (error) {
      console.log('[WebRTC] restoreAudioSettings failed:', error);
    }
  }

  async prepareRecoveryAudio(): Promise<void> {
    if (this.localStream && !isAudioLive(this.localStream)) {
      this.localStream = null;
    }
    if (!this.localStreamRequest) {
      this.localStreamRequest = this.getLocalStream().finally(() => {
        this.localStreamRequest = null;
      });
    }
    const stream = await this.localStreamRequest;
    if (!this.recovery) {
      // The call ended while the microphone was opening.
      if (!this.room_id) {
        stream.getTracks().forEach(track => track.stop());
        if (this.localStream === stream) {
          this.localStream = null;
        }
      }
      return;
    }
    await this._startAudioSession();
    this.restoreAudioSettings();
    useCallStore.setState({localStream: this.localStream});
  }

  /** Drops the old peer and all SDP/ICE state tied to it. Keeps the mic. */
  resetPeerForRecovery() {
    this._clearMediaCheck();
    this.stopConnectionMonitor();
    this.remoteTrack = null;
    const pc = this.peerConnection;
    this.peerConnection = null;
    this.isPeerConnectionReady = false;
    try {
      pc?.close();
    } catch (error) {
      console.log('[WebRTC] Closing stale peer failed:', error);
    }
    this.remoteStream = null;
    this.pendingICECandidates = [];
    this.pendingAnswer = null;
    this.heldLocalCandidates = null;
    this.awaitingRecoveryAnswer = false;
    this.hasEmittedConnected = false;
    this.peerJoinedReceived = true;
    useCallStore.setState({remoteStream: null});
  }

  /** Creates one fresh peer connection and sends a new offer. */
  async negotiateRecovery(): Promise<boolean> {
    if (!this.recovery || !this.room_id || !this.localStream) {
      return false;
    }
    if (this.peerConnection) {
      this.resetPeerForRecovery();
    }
    const roomId = this.room_id;
    const pc = this._createPeerConnection();
    this.heldLocalCandidates = [];
    useCallStore.setState({status: 'creating_offer'});

    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: false,
      voiceActivityDetection: false,
    });
    if (this.peerConnection !== pc) {
      return false;
    }
    await pc.setLocalDescription(offer);
    if (this.peerConnection !== pc) {
      return false;
    }

    this.awaitingRecoveryAnswer = true;
    const sent = socketService.emit('offer', {
      room_id: roomId,
      offer: {type: offer.type, sdp: offer.sdp},
    });
    logRecovery('CALL_RECOVERY', 'SDP_NEGOTIATION', {
      roomId,
      callId: this.callId,
      step: 'offer',
      sent,
    });
    this._onOfferSent(offer, roomId, sent);

    // Candidates follow the offer so the peer can match them to it.
    const held = this.heldLocalCandidates || [];
    this.heldLocalCandidates = null;
    if (!sent) {
      this.awaitingRecoveryAnswer = false;
      return false;
    }
    held.forEach(payload => socketService.emit('ice-candidate', payload));
    useCallStore.setState({status: 'waiting_answer'});
    return true;
  }

  private async _handleRecoveryAnswer(
    sdp: RTCSessionDescription,
    roomId: string,
  ) {
    const pc = this.peerConnection;
    const ufrag = sdpUfrag(sdp?.sdp);
    logDiag('answer_received', {
      room_id: roomId,
      recovering: true,
      ...describeSdp(sdp),
      ...describeStates(pc),
    });
    if (
      !pc ||
      !sdp?.sdp ||
      !this.awaitingRecoveryAnswer ||
      (roomId && String(roomId) !== this.room_id)
    ) {
      logRecovery('CALL_RECOVERY', 'SDP_NEGOTIATION', {
        roomId: this.room_id,
        step: 'stale_answer_ignored',
      });
      return;
    }
    this.awaitingRecoveryAnswer = false;
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      if (this.peerConnection !== pc) {
        return;
      }
      logRecovery('CALL_RECOVERY', 'SDP_NEGOTIATION', {
        roomId: this.room_id,
        callId: this.callId,
        step: 'answer',
      });
      logDiag('answer_applied', {room_id: roomId, ...describeStates(pc)});
      if (ufrag) {
        this.currentUfrags.add(ufrag);
      }
      this.pendingICECandidates = this.pendingICECandidates.filter(
        candidate => !this._dropStaleCandidate(candidate, ufrag),
      );
      await this._flushICECandidates();
      if (this.peerConnection !== pc) {
        return;
      }
      this.recovery?.onAnswer();
      this._syncRecoveryMedia();
    } catch (error: any) {
      logRecovery('CALL_RECOVERY', 'SDP_NEGOTIATION', {
        roomId: this.room_id,
        step: 'answer_failed',
        error: error?.message,
      });
      if (this.peerConnection === pc) {
        this.recovery?.onMediaLost();
      }
    }
  }

  /**
   * Peers can send valid candidates whose ufrag differs from their SDP, so
   * only candidates from an earlier negotiation of this call are stale.
   */
  private _dropStaleCandidate(candidate: any, remoteId: string | null) {
    const candidateId = candidateUfrag(candidate);
    const stale =
      !!candidateId &&
      candidateId !== remoteId &&
      this.retiredUfrags.has(candidateId);
    if (stale) {
      logDiag('remote_candidate_dropped', {
        ...describeCandidate(candidate),
        reason: 'previous_negotiation',
      });
    }
    return stale;
  }

  private async _handleRecoveryCandidate(
    candidate: IceCandidate,
    roomId: string,
  ) {
    if (!candidate || (roomId && String(roomId) !== this.room_id)) {
      logDiag('remote_candidate_dropped', {
        reason: candidate ? 'room_mismatch' : 'empty',
        expected: this.room_id,
        room_id: roomId,
      });
      return;
    }
    this._logRemoteCandidate(candidate, roomId);
    const pc = this.peerConnection as any;
    if (!pc) {
      logDiag('remote_candidate_dropped', {reason: 'no_peer'});
      return;
    }
    if (!pc.remoteDescription) {
      this.pendingICECandidates.push(candidate);
      return;
    }
    if (
      this._dropStaleCandidate(candidate, sdpUfrag(pc.remoteDescription.sdp))
    ) {
      return;
    }
    try {
      await this._addRemoteCandidate(pc, candidate);
    } catch (error) {
      console.log('[WebRTC] Recovery ICE candidate rejected:', error);
    }
  }

  private _syncRecoveryMedia() {
    if (!this.recovery || !this.peerConnection) {
      return;
    }
    const snapshot = this.getSnapshot();
    if (snapshot.connected) {
      if (!this.hasEmittedConnected) {
        this._startMonitor(this.peerConnection);
        this._checkConnection(this.peerConnection);
      }
    } else if (snapshot.lost) {
      this._clearMediaCheck();
      this.recovery.onMediaLost();
    }
  }

  private _emitRecoveryConnected() {
    this.restoreAudioSettings();
    this.emitState('connected');
    this.recovery?.onMediaConnected();
    this.verifyMediaFlow();
  }

  private _clearMediaCheck() {
    if (this.mediaCheckTimer) {
      clearTimeout(this.mediaCheckTimer);
      this.mediaCheckTimer = null;
    }
  }

  /** Logs MEDIA_CONNECTED only once RTP audio has moved in both directions. */
  verifyMediaFlow(attempt: number = 0) {
    this._clearMediaCheck();
    const pc = this.peerConnection;
    if (!pc) {
      return;
    }
    this.mediaCheckTimer = setTimeout(async () => {
      this.mediaCheckTimer = null;
      let bytesReceived = 0;
      let bytesSent = 0;
      try {
        const stats: any = await pc.getStats();
        stats.forEach((report: any) => {
          if ((report.kind || report.mediaType) !== 'audio') {
            return;
          }
          if (report.type === 'inbound-rtp') {
            bytesReceived += Number(report.bytesReceived) || 0;
          } else if (report.type === 'outbound-rtp') {
            bytesSent += Number(report.bytesSent) || 0;
          }
        });
      } catch (error) {
        console.log('[WebRTC] Media stats unavailable:', error);
      }
      if (this.peerConnection !== pc) {
        return;
      }
      const details = {
        roomId: this.room_id,
        callId: this.callId,
        bytesReceived,
        bytesSent,
      };
      if (bytesReceived > 0 && bytesSent > 0) {
        logRecovery('CALL_RECOVERY', 'MEDIA_CONNECTED', details);
      } else if (attempt + 1 < MEDIA_CHECK_ATTEMPTS) {
        this.verifyMediaFlow(attempt + 1);
      } else {
        logRecovery('SESSION_RECOVERY', 'FAILED', {
          ...details,
          reason: 'two_way_audio_not_confirmed',
        });
      }
    }, MEDIA_CHECK_INTERVAL_MS);
  }

  cleanup(stopAudio: boolean = true) {
    if (this.peerConnection) {
      logDiag('cleanup', {
        room_id: this.room_id,
        mediaConfirmed: this.hasEmittedConnected,
        queuedCandidates: this.pendingICECandidates.length,
        ...describeStates(this.peerConnection),
      });
    }
    this.stopConnectionMonitor();
    this.remoteTrack = null;
    this.seenRemoteCandidates.clear();
    this.currentUfrags.clear();
    this.retiredUfrags.clear();
    this._clearMediaCheck();
    this.recovery = null;
    this.awaitingRecoveryAnswer = false;
    this.heldLocalCandidates = null;
    this.pendingAnswer = null;
    socketService.clearRoomMembership('call');

    if (stopAudio) {
      this.stopAudioSession();
    }

    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    if (this.remoteStream) {
      this.remoteStream.getTracks().forEach(track => track.stop());
      this.remoteStream = null;
    }

    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
      this.isPeerConnectionReady = false;
    }

    this.callId = null;
    this.callerId = null;
    this.calleeId = null;
    this.room_id = null;
    this.pendingICECandidates = [];
    this.peerJoinedReceived = false;
    this.hasEmittedConnected = false;

    useCallStore.setState({status: 'ended'});
  }

  private stopAudioSession(): void {
    try {
      InCallManager.stop();
      this.isAudioSessionStarted = false;
    } catch (error) {
      console.error('[InCallManager] Error stopping audio session:', error);
    }
  }
}

export const webRTCService = new WebRTCService();
export const getWebRTCService = (): WebRTCService => webRTCService;

let onEstablishedPeerRejoin: (() => void) | null = null;

/** Handles a repeated peer_joined on a call that already negotiated. */
export const setPeerRejoinHandler = (handler: (() => void) | null) => {
  onEstablishedPeerRejoin = handler;
};

let listenersSetup = false;
let lastSocketId: string | null = null;

export const setupWebRTCListeners = () => {
  const socket = socketService.getSocket();
  if (!socket) {
    console.log('[WebRTC] No socket available for setting up listeners');
    return;
  }

  if (listenersSetup && lastSocketId === socket.id) {
    return;
  }

  lastSocketId = socket.id || null;
  listenersSetup = true;

  (socket as any).off('offer');
  (socket as any).off('answer');
  (socket as any).off('ice-candidate');
  (socket as any).off('peer_joined');

  const svc = getWebRTCService();

  // (socket as any).on('peer_joined', async (data: any) => {
  //   try {
  //     // peer_joined must provide enough for role determination.
  //     // Required payload key is room_id.
  //     const room_id: string | null = data?.room_id ?? null;
  //     if (!room_id) {
  //       console.warn('[WebRTC] peer_joined: missing room_id');
  //       return;
  //     }

  //     const currentCallId = svc.getCallId();
  //     const currentCallerId = svc.getCallerId();
  //     const currentCalleeId = svc.getCalleeId();

  //     await svc.handlePeerJoined({
  //       callId: currentCallId || data?.callId || '',
  //       callerId: currentCallerId || data?.callerId || '',
  //       calleeId: currentCalleeId || data?.calleeId || '',
  //       room_id,
  //       callerName: data?.callerName || '',
  //       callerImage: data?.callerImage || '',
  //       consultationType: 'call' as any,
  //     } as any);
  //   } catch (error) {
  //     console.error('[WebRTC] peer_joined listener FAILED:', error);
  //   }
  // });

  (socket as any).on('peer_joined', async () => {
    try {
      console.log('[WebRTC] peer_joined RECEIVED');

      if (svc.isRecovering()) {
        svc.handleRecoveryPeerJoined();
        return;
      }
      if (svc.hasNegotiated() && onEstablishedPeerRejoin) {
        onEstablishedPeerRejoin();
        return;
      }

      const currentRoomId = svc.getRoomId();

      if (!currentRoomId) {
        console.warn('[WebRTC] No currentRoomId found');
        return;
      }

      const currentCallId = svc.getCallId();
      const currentCallerId = svc.getCallerId();
      const currentCalleeId = svc.getCalleeId();

      await svc.handlePeerJoined({
        callId: currentCallId || '',
        callerId: currentCallerId || '',
        calleeId: currentCalleeId || '',
        room_id: currentRoomId,
        callerName: '',
        callerImage: '',
        consultationType: 'call' as any,
      } as any);
    } catch (error) {
      console.error('[WebRTC] peer_joined listener FAILED:', error);
    }
  });

  // (socket as any).on('offer', async (data: any) => {
  //   try {
  //     await svc.handleOffer({
  //       sdp: data.offer,
  //       callId: data.callId,
  //       callerId: data.callerId,
  //     });
  //   } catch (error) {
  //     console.error('[WebRTC] handleOffer failed:', error);
  //   }
  // });

  (socket as any).on('answer', async (data: any) => {
    try {
      await svc.handleAnswer({
        sdp: data.answer,
        room_id: data.room_id,
      });
    } catch (error) {
      console.error('[WebRTC] handleAnswer failed:', error);
    }
  });

  (socket as any).on('ice-candidate', async (data: any) => {
    try {
      await svc.handleIceCandidate({
        candidate: data.candidate,
        room_id: data.room_id,
      });
    } catch (error) {
      console.error('[WebRTC] handleIceCandidate failed:', error);
    }
  });
};
