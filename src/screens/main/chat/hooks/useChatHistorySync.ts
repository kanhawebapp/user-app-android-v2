import {useCallback, useEffect, useRef} from 'react';
import {AppState, AppStateStatus} from 'react-native';
import {getChatMessagesByRoomId} from '../../../../services/api/chatMessage/chat-messages.api';
import {ChatRoomMessage} from '../../../../services/api/chatMessage/chat-messages.types';
import {useChatStore} from '../../../../services/chat/chat.store';
import {logRecovery} from '../../../../services/session/recovery.utils';

interface UseChatHistorySyncProps {
  roomId: string;
  socket: any;
  onHistory: (messages: ChatRoomMessage[]) => void;
}

const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1500;

const isValidRoomId = (roomId: string | null | undefined): roomId is string =>
  !!roomId && roomId !== 'undefined' && roomId !== 'null';

/**
 * Recovers messages missed while the socket could not deliver them
 * (app backgrounded, socket dropped, ChatScreen unmounted) by merging
 * getChatMessages(roomId) into the live message list.
 */
export const useChatHistorySync = ({
  roomId,
  socket,
  onHistory,
}: UseChatHistorySyncProps) => {
  const activeRoomRef = useRef<string | null>(null);
  const inFlightRoomRef = useRef<string | null>(null);
  const refetchQueuedRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onHistoryRef = useRef(onHistory);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const socketRef = useRef(socket);

  useEffect(() => {
    onHistoryRef.current = onHistory;
  }, [onHistory]);

  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const fetchHistory = useCallback(
    async (attempt: number = 0) => {
      const targetRoom = activeRoomRef.current;
      if (!isValidRoomId(targetRoom)) {
        return;
      }

      // One request per room at a time; a trigger that arrives mid-flight is
      // coalesced into a single follow-up so nothing after it is missed.
      if (inFlightRoomRef.current === targetRoom) {
        refetchQueuedRef.current = true;
        return;
      }

      clearRetryTimer();
      inFlightRoomRef.current = targetRoom;
      refetchQueuedRef.current = false;

      let failed = false;
      const session = useChatStore.getState().activeSession;
      const sessionId =
        session?.roomId === targetRoom ? session.sessionId : null;
      if (sessionId) {
        logRecovery('CHAT_RECOVERY', 'HISTORY_FETCH', {
          roomId: targetRoom,
          sessionId,
          attempt,
        });
      }
      try {
        const history = await getChatMessagesByRoomId(targetRoom);
        if (activeRoomRef.current === targetRoom) {
          onHistoryRef.current(history);
          if (sessionId) {
            logRecovery('CHAT_RECOVERY', 'MESSAGES_RESTORED', {
              roomId: targetRoom,
              sessionId,
              count: history.length,
            });
          }
        }
      } catch (error: any) {
        failed = true;
        console.log(
          '[ChatHistorySync] getChatMessages failed:',
          error?.message || error,
        );
      } finally {
        if (inFlightRoomRef.current === targetRoom) {
          inFlightRoomRef.current = null;
        }
      }

      if (activeRoomRef.current !== targetRoom) {
        return;
      }

      if (refetchQueuedRef.current) {
        fetchHistory(0);
        return;
      }

      if (failed && attempt < MAX_RETRIES) {
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null;
          fetchHistory(attempt + 1);
        }, RETRY_BASE_DELAY_MS * 2 ** attempt);
      }
    },
    [clearRetryTimer],
  );

  // Mount / room change (ChatScreen opened or reopened).
  useEffect(() => {
    if (!isValidRoomId(roomId)) {
      activeRoomRef.current = null;
      return;
    }

    activeRoomRef.current = roomId;
    fetchHistory();

    return () => {
      activeRoomRef.current = null;
      refetchQueuedRef.current = false;
      clearRetryTimer();
    };
  }, [roomId, fetchHistory, clearRetryTimer]);

  // Foreground: reconnect the existing socket if the OS dropped it (rejoin
  // happens on its `connect` in useChatSocket) and pull missed messages.
  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextAppState: AppStateStatus) => {
        const previous = appStateRef.current;
        appStateRef.current = nextAppState;

        if (
          nextAppState !== 'active' ||
          !/inactive|background/.test(previous)
        ) {
          return;
        }

        const currentSocket = socketRef.current;
        if (currentSocket && !currentSocket.connected) {
          console.log('[ChatHistorySync] Foreground: reconnecting socket');
          currentSocket.connect();
        }

        fetchHistory();
      },
    );

    return () => subscription.remove();
  }, [fetchHistory]);

  return {refreshHistory: fetchHistory};
};
