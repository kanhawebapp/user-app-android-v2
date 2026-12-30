import {graphqlRequest} from '../graphql.client';
import type {
  ActiveSession,
  ActiveSessionLookup,
  GetUserActiveChatCallResponse,
  GetUserActiveChatCallResult,
} from './active-session.types';

const GET_USER_ACTIVE_CHAT_CALL = `
query GetUserActiveChatCall {
  getUserActiveChatCall {
    success
    message
    data {
      type
      roomId
      callId
      sessionId
      userId
      astrologerId
      astrologerName
      intakeId
      remainingSeconds
    }
  }
}
`;

const toId = (value: unknown): string => {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return '';
  }
  const id = String(value).trim();
  return id === 'undefined' || id === 'null' ? '' : id;
};

export const parseActiveSession = (
  result: GetUserActiveChatCallResult | null | undefined,
): ActiveSessionLookup => {
  if (!result || result.success !== true || !result.data) {
    return {status: 'none', message: result?.message ?? undefined};
  }

  const data = result.data;
  const type = toId(data.type).toUpperCase();
  if (type !== 'CHAT' && type !== 'CALL') {
    return {status: 'invalid', reason: 'type'};
  }
  const roomId = toId(data.roomId);
  if (!roomId) {
    return {status: 'invalid', reason: 'roomId'};
  }
  const sessionId = toId(data.sessionId);
  if (!sessionId) {
    return {status: 'invalid', reason: 'sessionId'};
  }
  const raw = data.remainingSeconds;
  const remainingSeconds =
    typeof raw === 'number' || (typeof raw === 'string' && raw.trim())
      ? Number(raw)
      : NaN;
  if (!Number.isFinite(remainingSeconds)) {
    return {status: 'invalid', reason: 'remainingSeconds'};
  }

  const session: ActiveSession = {
    type,
    roomId,
    // Signaling is keyed by room_id; callId only identifies the call locally.
    callId: type === 'CALL' ? toId(data.callId) || roomId : null,
    sessionId,
    userId: toId(data.userId),
    astrologerId: toId(data.astrologerId),
    astrologerName: data.astrologerName?.trim?.() || 'Astrologer',
    intakeId: toId(data.intakeId),
    remainingSeconds: Math.max(0, Math.ceil(remainingSeconds)),
  };

  return remainingSeconds > 0
    ? {status: 'active', session}
    : {status: 'expired', session};
};

export const getUserActiveChatCall = async (): Promise<ActiveSessionLookup> => {
  const response = await graphqlRequest<GetUserActiveChatCallResponse>(
    'GetUserActiveChatCall',
    GET_USER_ACTIVE_CHAT_CALL,
  );

  console.log('response>>', response);
  return parseActiveSession(response?.getUserActiveChatCall);
};
