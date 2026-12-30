import { useEffect, useRef, useState } from 'react';
import { socketService } from '../../../../services/socket/socket.service';
import { SOCKET_EVENTS } from '../../../../services/socket/socket.events';
import { ChatMessage } from '../types';
import { parseMessageTime } from '../utils/chatMessageSync';

interface UseChatSocketProps {
  roomId: string;
  userId?: string;
  onReceiveMessage: (message: ChatMessage) => void;
  onTyping: (isTyping: boolean) => void;
  onChatCompleted: () => void;
  onRechargeSuccess: (time: number) => void;
  onRechargeFail: () => void;
  onReconnected?: () => void;
}

export const useChatSocket = ({
  roomId,
  userId,
  onReceiveMessage,
  onTyping,
  onChatCompleted,
  onRechargeSuccess,
  onRechargeFail,
  onReconnected,
}: UseChatSocketProps) => {
  const [socket, setSocket] = useState(() => socketService.getSocket());
  const joinedRef = useRef(false);

  // Bind listeners if the shared socket appears after mount.
  useEffect(() => {
    setSocket(socketService.getSocket());
    return socketService.addConnectListener(next => setSocket(next));
  }, []);

  const onReconnectedRef = useRef(onReconnected);
  useEffect(() => {
    onReconnectedRef.current = onReconnected;
  }, [onReconnected]);

  // Join chat room effect. A reconnected socket has a new server-side id and
  // is no longer in the room, so join again on every `connect`.
  useEffect(() => {
    if (!roomId || !socket || joinedRef.current) {
      return;
    }

    const roomIdStr = String(roomId);
    if (!roomIdStr || roomIdStr === 'undefined' || roomIdStr === 'null') {
      console.warn('[ChatScreen] Invalid roomId, not joining:', roomId);
      return;
    }

    joinedRef.current = true;

    const joinRoom = () => {
      console.log('[ChatScreen] Joining chat room with roomId:', roomId);
      socketService.joinChatRoom(roomIdStr, userId);
    };

    const handleConnect = () => {
      joinRoom();
      onReconnectedRef.current?.();
    };

    if (socket.connected) {
      joinRoom();
    }
    (socket as any).on(SOCKET_EVENTS.CONNECT, handleConnect);

    return () => {
      (socket as any).off(SOCKET_EVENTS.CONNECT, handleConnect);
      joinedRef.current = false;
    };
  }, [socket, roomId, userId]);

  // Chat completed / leave event listeners
  // End Chat emits chatCompleted; astrologer/user leave often emits leave_chat.
  // Both must reach onChatCompleted so RatingModal can open (same as End Chat).
  useEffect(() => {
    if (!socket || !roomId) {
      return;
    }

    const handleChatCompleted = (data: any) => {
      if (!data) {
        return;
      }

      const dataRoomId = data?.roomId || data?.room_id || data?.roomid;
      if (dataRoomId && dataRoomId !== roomId) {
        return;
      }

      console.log('[CHAT COMPLETED - BOTH SIDE SYNC]', data);
      onChatCompleted();
    };

    const handleLeaveChat = (data: any) => {
      if (!data) {
        return;
      }

      const dataRoomId = data?.roomId || data?.room_id || data?.roomid;
      // Same permissive room check as chatCompleted (allow missing roomId).
      if (dataRoomId && dataRoomId !== roomId) {
        return;
      }

      console.log('[CHAT LEAVE - BOTH SIDE SYNC]', data);
      onChatCompleted();
    };

    socket.off(SOCKET_EVENTS.CHAT_COMPLETED, handleChatCompleted);
    socket.off(SOCKET_EVENTS.CHAT_COMPLETED_EVENT, handleChatCompleted);
    socket.off(SOCKET_EVENTS.LEAVE_CHAT_EVENT, handleLeaveChat);

    // CHAT_COMPLETED and CHAT_COMPLETED_EVENT share the same event name.
    socket.on(SOCKET_EVENTS.CHAT_COMPLETED_EVENT, handleChatCompleted);
    socket.on(SOCKET_EVENTS.LEAVE_CHAT_EVENT, handleLeaveChat);

    return () => {
      socket.off(SOCKET_EVENTS.CHAT_COMPLETED, handleChatCompleted);
      socket.off(SOCKET_EVENTS.CHAT_COMPLETED_EVENT, handleChatCompleted);
      socket.off(SOCKET_EVENTS.LEAVE_CHAT_EVENT, handleLeaveChat);
    };
  }, [socket, roomId, onChatCompleted]);

  // Message and typing event listeners
  useEffect(() => {
    if (!socket || !roomId) {
      return;
    }

    const handleReceiveMessage = (data: any) => {
      if (!data) {
        return;
      }

      const messageRoomId = data?.roomId || data?.room_id || data?.roomid;
      if (messageRoomId && messageRoomId !== roomId) {
        return;
      }

      console.log('[ChatScreen] Received message:-----------', data);

      const messageId =
        data?.msg_id || data?.id || data?.messageId || Date.now().toString();
      let messageText = data?.message;
      if (typeof messageText === 'object' && messageText !== null) {
        messageText = (messageText as any).message;
      }

      const incomingImage = data?.image || null;

      if (!messageText && !incomingImage) {
        return;
      }

      // const message: ChatMessage = {
      //   id: messageId,
      //   text: messageText,
      //   sender: data?.sender === 'user' ? 'user' : 'astrologer',
      //   timestamp: parseTime(data?.time || data?.timestamp),
      //   read: data?.sender === 'astrologer',
      //   isLiked: false,
      //   status: 'delivered',
      //   replyTo: data?.replyTo || null,
      // };
      const message: ChatMessage = {
        id: messageId,
        text: data?.message || '',
        image: data?.image || null, //  ADD THIS
        sender: data?.sender === 'user' ? 'user' : 'astrologer',
        timestamp: parseMessageTime(data?.time || data?.timestamp),
        read: data?.sender === 'astrologer',
        isLiked: false,
        status: 'delivered',
        replyTo: data?.replyTo || null,
      };

      onReceiveMessage(message);
    };

    const handleTyping = (data: any) => {
      if (!data) {
        return;
      }

      const messageRoomId = data?.roomId || data?.room_id || data?.roomid;
      if (messageRoomId && messageRoomId !== roomId) {
        return;
      }

      console.log('[Typing Event Received]', data);

      const isAstrologerTyping = true;

      if (isAstrologerTyping && data?.user_name !== 'User') {
        onTyping(data?.isTyping ?? data?.typing ?? false);
      }
    };

    (socket as any).on(SOCKET_EVENTS.RECEIVE_MESSAGE, handleReceiveMessage);
    (socket as any).on(SOCKET_EVENTS.TYPING_STATUS, handleTyping);

    return () => {
      socket.off(SOCKET_EVENTS.RECEIVE_MESSAGE, handleReceiveMessage);
      socket.off(SOCKET_EVENTS.TYPING_STATUS, handleTyping);
    };
  }, [socket, roomId, onReceiveMessage, onTyping]);

  // Recharge event listeners
  useEffect(() => {
    if (!socket || !roomId) {
      return;
    }

    // console.log('[Socket] Listening for recharge events');

    const RECHARGE_SUCCESS_EVENTS = [
      'recharge_complted',
      'recharge_completed',
      'recharge_success',
    ];

    const RECHARGE_FAIL_EVENTS = ['customer_recharge_fail', 'recharge_failed'];

    const handleRechargeCompleted = (data: any) => {
      if (!data) {
        return;
      }

      console.log('[Recharge SUCCESS EVENT]', data);

      const dataRoomId = data?.roomId || data?.room_id || data?.roomid;
      if (dataRoomId && dataRoomId !== roomId) {
        console.warn('[Recharge] Room mismatch but still handling recharge', {
          dataRoomId,
          roomId,
        });
      }

      const parsedTime = parseInt(data?.duetime, 10);
      if (!isNaN(parsedTime) && parsedTime > 0) {
        onRechargeSuccess(parsedTime);
      } else {
        onRechargeSuccess(0);
      }
    };

    const handleRechargeFailed = (data: any) => {
      if (!data) {
        return;
      }

      console.log('[Recharge FAIL EVENT]', data);

      const dataRoomId = data?.roomId || data?.room_id || data?.roomid;
      if (dataRoomId && dataRoomId !== roomId) {
        console.warn('[Recharge] Room mismatch but still handling fail', {
          dataRoomId,
          roomId,
        });
      }

      onRechargeFail();
    };

    RECHARGE_SUCCESS_EVENTS.forEach(event => {
      (socket as any).off(event, handleRechargeCompleted);
      (socket as any).on(event, handleRechargeCompleted);
    });

    RECHARGE_FAIL_EVENTS.forEach(event => {
      (socket as any).off(event, handleRechargeFailed);
      (socket as any).on(event, handleRechargeFailed);
    });

    return () => {
      RECHARGE_SUCCESS_EVENTS.forEach(event => {
        (socket as any).off(event, handleRechargeCompleted);
      });
      RECHARGE_FAIL_EVENTS.forEach(event => {
        (socket as any).off(event, handleRechargeFailed);
      });
    };
  }, [socket, roomId, onRechargeSuccess, onRechargeFail]);
};
