export type ActiveSessionType = 'CHAT' | 'CALL';

/** Active chat or call confirmed by getUserActiveChatCall. */
export interface ActiveSession {
  type: ActiveSessionType;
  roomId: string;
  callId: string | null;
  sessionId: string;
  userId: string;
  astrologerId: string;
  astrologerName: string;
  intakeId: string;
  remainingSeconds: number;
}

export interface RawActiveSession {
  type?: string | null;
  roomId?: string | null;
  callId?: string | null;
  sessionId?: string | null;
  userId?: string | null;
  astrologerId?: string | null;
  astrologerName?: string | null;
  intakeId?: string | null;
  remainingSeconds?: number | string | null;
}

export interface GetUserActiveChatCallResult {
  success?: boolean | null;
  message?: string | null;
  data?: RawActiveSession | null;
}

export interface GetUserActiveChatCallResponse {
  getUserActiveChatCall?: GetUserActiveChatCallResult | null;
}

export type ActiveSessionLookup =
  | {status: 'active'; session: ActiveSession}
  | {status: 'expired'; session: ActiveSession}
  | {status: 'none'; message?: string}
  | {status: 'invalid'; reason: string};
