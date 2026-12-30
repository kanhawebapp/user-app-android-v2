import {CallConfig} from './call.types';

/**
 * Diagnostic helpers for WebRTC calls. Output never includes TURN
 * credentials, ICE passwords or raw IP addresses.
 */

export const logDiag = (event: string, details: object = {}) => {
  try {
    // One JSON line stays readable in logcat, where nested objects collapse.
    console.log(`[WebRTC Diag] ${event} ${JSON.stringify(details)}`);
  } catch (error) {
    console.log(`[WebRTC Diag] ${event}`);
  }
};

type Counts = Record<string, number>;

const count = (counts: Counts, key: string) => {
  counts[key] = (counts[key] || 0) + 1;
};

const serverUrls = (server: CallConfig['iceServers'][number]): string[] =>
  ([] as string[]).concat(server.urls || []);

const urlHost = (url: string) =>
  /^(?:stun|turns?):([^:?]+)/i.exec(url)?.[1] ?? null;

export const getTurnHosts = (config: CallConfig): string[] =>
  (config.iceServers || [])
    .reduce<string[]>((all, server) => all.concat(serverUrls(server)), [])
    .filter(url => /^turns?:/i.test(url))
    .map(urlHost)
    .filter((host): host is string => !!host);

export const describeIceConfig = (config: CallConfig) => ({
  iceServers: (config.iceServers || []).map(server => ({
    urls: serverUrls(server),
    hasUsername: !!server.username,
    hasCredential: !!server.credential,
  })),
  iceTransportPolicy: (config as any).iceTransportPolicy || 'all (default)',
  iceCandidatePoolSize: config.iceCandidatePoolSize ?? 0,
  bundlePolicy: config.bundlePolicy,
  rtcpMuxPolicy: config.rtcpMuxPolicy,
});

export const describeStates = (pc: any) => ({
  iceGatheringState: pc?.iceGatheringState ?? null,
  iceConnectionState: pc?.iceConnectionState ?? null,
  connectionState: pc?.connectionState ?? null,
  signalingState: pc?.signalingState ?? null,
});

export const describeTrack = (track: any) =>
  track
    ? {
        kind: track.kind,
        enabled: track.enabled,
        muted: track.muted,
        readyState: track.readyState,
      }
    : null;

const addressKind = (address?: string) => {
  if (!address) {
    return 'unknown';
  }
  if (address.endsWith('.local')) {
    return 'mdns';
  }
  if (address.includes(':')) {
    return 'ipv6';
  }
  return /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
    address,
  )
    ? 'ipv4-private'
    : 'ipv4-public';
};

export const describeCandidate = (candidate: any, turnHosts?: string[]) => {
  const line = String(candidate?.candidate ?? '');
  const parts = line.trim().split(/\s+/);
  const type = /(?:^|\s)typ\s+(\S+)/.exec(line)?.[1] ?? 'unknown';
  const address = parts[4];
  return {
    type,
    protocol: parts[2]?.toLowerCase() ?? 'unknown',
    addressKind: addressKind(address),
    sdpMid: candidate?.sdpMid ?? null,
    sdpMLineIndex: candidate?.sdpMLineIndex ?? null,
    ...(turnHosts && type === 'relay'
      ? {fromConfiguredTurn: turnHosts.includes(address)}
      : {}),
  };
};

export const describeSdp = (description: any) => {
  const sdp: string =
    typeof description?.sdp === 'string' ? description.sdp : '';
  const candidates: Counts = {};
  (sdp.match(/a=candidate:[^\r\n]*/g) || []).forEach(line =>
    count(candidates, describeCandidate({candidate: line.slice(2)}).type),
  );
  const summary = {
    type: description?.type ?? null,
    length: sdp.length,
    hasAudio: /^m=audio /m.test(sdp),
    audioRejected: /^m=audio 0 /m.test(sdp),
    direction:
      /^a=(sendrecv|sendonly|recvonly|inactive)/m.exec(sdp)?.[1] ?? null,
    hasIceUfrag: /^a=ice-ufrag:/m.test(sdp),
    hasIcePwd: /^a=ice-pwd:/m.test(sdp),
    hasFingerprint: /^a=fingerprint:/m.test(sdp),
    setup: /^a=setup:(\S+)/m.exec(sdp)?.[1] ?? null,
    hasBundle: /^a=group:BUNDLE/m.test(sdp),
    hasRtcpMux: /^a=rtcp-mux/m.test(sdp),
    candidates,
  };
  const missing = (
    ['hasAudio', 'hasIceUfrag', 'hasIcePwd', 'hasFingerprint'] as const
  ).filter(key => !summary[key]);
  return {...summary, valid: missing.length === 0, missing};
};

/**
 * react-native-webrtc rejects a candidate unless both sdpMid and
 * sdpMLineIndex are set. Fill in whichever one is missing from the SDP.
 */
export const completeCandidate = (candidate: any, sdp?: string | null) => {
  if (!candidate || typeof candidate !== 'object') {
    return candidate;
  }
  const hasMid = candidate.sdpMid != null;
  const hasIndex = candidate.sdpMLineIndex != null;
  if (hasMid && hasIndex) {
    return candidate;
  }
  const mids = (sdp || '')
    .split(/^m=/m)
    .slice(1)
    .map(section => /^a=mid:(\S+)/m.exec(section)?.[1] ?? null);
  if (hasMid) {
    const index = mids.indexOf(String(candidate.sdpMid));
    return index < 0 ? candidate : {...candidate, sdpMLineIndex: index};
  }
  const index = hasIndex ? Number(candidate.sdpMLineIndex) : 0;
  return mids[index] == null
    ? candidate
    : {...candidate, sdpMid: mids[index], sdpMLineIndex: index};
};

const num = (value: any) => Number(value) || 0;

const describeStatsCandidate = (report: any) =>
  report
    ? {
        type: report.candidateType ?? 'unknown',
        protocol: report.protocol ?? null,
        relayProtocol: report.relayProtocol ?? null,
        networkType: report.networkType ?? null,
        addressKind: addressKind(report.address || report.ip),
      }
    : null;

export const summarizeStats = (stats: any) => {
  const byId = new Map<string, any>();
  stats.forEach((report: any, id: string) => {
    byId.set(report.id ?? id, report);
  });

  const localCandidates: Counts = {};
  const remoteCandidates: Counts = {};
  const pairStates: Counts = {};
  const pairs: any[] = [];
  const inbound = {packets: 0, bytes: 0, packetsLost: 0};
  const outbound = {packets: 0, bytes: 0};
  let checksSent = 0;
  let checksAnswered = 0;
  let checksReceived = 0;
  let selectedId: string | null = null;
  let dtlsState: string | null = null;
  let remoteRoundTripTime: number | null = null;

  byId.forEach(report => {
    const isAudio = (report.kind || report.mediaType) === 'audio';
    switch (report.type) {
      case 'local-candidate':
        count(localCandidates, report.candidateType ?? 'unknown');
        break;
      case 'remote-candidate':
        count(remoteCandidates, report.candidateType ?? 'unknown');
        break;
      case 'transport':
        selectedId = selectedId || report.selectedCandidatePairId || null;
        dtlsState = dtlsState || report.dtlsState || null;
        break;
      case 'candidate-pair':
        pairs.push(report);
        count(pairStates, report.state ?? 'unknown');
        checksSent += num(report.requestsSent);
        checksAnswered += num(report.responsesReceived);
        checksReceived += num(report.requestsReceived);
        break;
      case 'inbound-rtp':
        if (isAudio) {
          inbound.packets += num(report.packetsReceived);
          inbound.bytes += num(report.bytesReceived);
          inbound.packetsLost += num(report.packetsLost);
        }
        break;
      case 'outbound-rtp':
        if (isAudio) {
          outbound.packets += num(report.packetsSent);
          outbound.bytes += num(report.bytesSent);
        }
        break;
      case 'remote-inbound-rtp':
        if (isAudio) {
          remoteRoundTripTime = report.roundTripTime ?? null;
        }
        break;
    }
  });

  const pair =
    (selectedId && byId.get(selectedId)) ||
    pairs.find(p => p.selected) ||
    pairs.find(p => p.nominated && p.state === 'succeeded') ||
    null;

  return {
    localCandidates,
    remoteCandidates,
    pairStates,
    iceChecks: {
      sent: checksSent,
      answered: checksAnswered,
      received: checksReceived,
    },
    selectedPair: pair
      ? {
          state: pair.state ?? null,
          nominated: !!pair.nominated,
          local: describeStatsCandidate(byId.get(pair.localCandidateId)),
          remote: describeStatsCandidate(byId.get(pair.remoteCandidateId)),
          roundTripTime: pair.currentRoundTripTime ?? null,
          bytesSent: num(pair.bytesSent),
          bytesReceived: num(pair.bytesReceived),
        }
      : null,
    dtlsState,
    inboundAudio: inbound,
    outboundAudio: outbound,
    remoteRoundTripTime,
  };
};

export type StatsSummary = ReturnType<typeof summarizeStats>;
