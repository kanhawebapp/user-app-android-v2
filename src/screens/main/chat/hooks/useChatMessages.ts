import { useState, useCallback, useEffect, useRef } from 'react';
import { ChatMessage, ReplyToData } from '../types';
import { ChatRoomMessage } from '../../../../services/api/chatMessage/chat-messages.types';
import { useChatStore } from '../../../../services/chat/chat.store';
import { socketService } from '../../../../services/socket/socket.service';
import {
  mapRoomMessageToChatMessage,
  mergeHistoryMessages,
} from '../utils/chatMessageSync';

interface UseChatMessagesProps {
  socket: any;
  roomId: string;
  userId?: string;
  astrologerId?: string;
  astrologerName: string;
  chatStatus: string;
}

const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

const WELCOME_MESSAGES = [
  {
    sender: 'Astrologer',
    message:
      '🙏 Namaste! Dhwani Astro mein aapka hardik swagat hai. ',
  },
  {
    sender: 'Astrologer',
    message:
      '✨ Hamare astrologer aapki request review kar rahe hain aur jald hi aapse connect honge.',
  },
];

export const useChatMessages = ({
  socket,
  roomId,
  userId,
  astrologerId,
  astrologerName,
  chatStatus,
}: UseChatMessagesProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const store = useChatStore.getState();
    if (!roomId || store.liveMessagesRoomId !== roomId) {
      return [];
    }
    const buffered = store.bufferedMessages
      .map(mapRoomMessageToChatMessage)
      .filter((msg): msg is ChatMessage => msg !== null);
    const restored = store.liveMessages.map(msg =>
      msg.status === 'sending' ? { ...msg, status: 'sent' as const } : msg,
    );
    return mergeHistoryMessages(restored, buffered);
  });
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<ReplyToData | null>(null);
  const [isTyping, setIsTyping] = useState(false);

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    useChatStore.getState().takeBufferedMessages();
  }, []);

  // Keep the conversation available if ChatScreen is remounted.
  useEffect(() => {
    const store = useChatStore.getState();
    if (roomId && messages.length > 0 && store.roomId === roomId) {
      store.setLiveMessages(roomId, messages);
    }
  }, [messages, roomId]);

  // Add a message to the list
  const addMessage = useCallback((message: ChatMessage) => {
    setMessages(prev => {
      if (prev.some(m => m.id === message.id)) {
        return prev;
      }
      return [...prev, message];
    });
  }, []);

  // Merge server history (getChatMessages) into the live list.
  const mergeHistory = useCallback((history: ChatRoomMessage[]) => {
    const mapped = history
      .map(mapRoomMessageToChatMessage)
      .filter((msg): msg is ChatMessage => msg !== null);

    if (mapped.length === 0) {
      return;
    }

    setMessages(prev => mergeHistoryMessages(prev, mapped));
  }, []);

  // console.log('room iddd=-=-==-=-=-=-====', roomId);

  // Clear all messages
  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  // Greeting messages when chat becomes active
  useEffect(() => {
    if (messages.length === 0 && chatStatus === 'active') {
      const greetingMessages: ChatMessage[] = WELCOME_MESSAGES.map(
        (msg, index) => ({
          id: `greeting-${index}`,
          text: msg.message,
          sender: 'astrologer' as const,
          timestamp: new Date(),
          read: true,
          isLiked: false,
          status: 'delivered' as const,
        }),
      );
      setMessages(prev => (prev.length === 0 ? greetingMessages : prev));
    }
  }, [messages.length, chatStatus]);

  // Input change handler with typing indicator
  const handleInputChange = useCallback(
    (text: string) => {
      setInputText(text);

      if (!socket || !roomId) {
        return;
      }

      socket.emit('typing', {
        room_id: roomId,
        typing: text.length > 0,
        user_name: 'User',
      });

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing', {
          room_id: roomId,
          typing: false,
          user_name: 'User',
        });
      }, 2000);
    },
    [socket, roomId],
  );


  const sendMessage = useCallback(
    (payload: { text?: string; image?: string | null }) => {
      const activeSocket: any = socketService.getSocket() || socket;
      if (!roomId || !userId || !activeSocket) {
        return;
      }

      const { text = '', image = null } = payload;

      if (!text.trim() && !image) {
        return;
      } // 🔥 IMPORTANT

      const messageId = generateId();

      const userMessage: ChatMessage = {
        id: messageId,
        text: text,
        sender: 'user',
        timestamp: new Date(),
        read: false,
        isLiked: false,
        status: 'sending',
        replyTo: replyTo,
        image: image || null,
      };

      setMessages(prev => [...prev, userMessage]);
      setInputText('');
      setReplyTo(null);

      // const payloadToSend = {
      //   room_id: String(roomId),
      //   msg_id: messageId,
      //   sender_id: userId,
      //   received_id: astrologerId || '',
      //   sender: 'user',
      //   message: text,
      //   image: image,
      //   time: new Date().toISOString(),
      //   replyTo: replyTo,
      // };
      const indianTime = new Date().toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });

      const payloadToSend = {
        room_id: String(roomId),
        msg_id: messageId,
        sender_id: userId,
        received_id: astrologerId || '',
        sender: 'user',
        message: text,
        image,
        time: indianTime,
        replyTo,
      };

      // 🔥 BOTH EVENTS (as your backend expects)
      // socket.emit(SOCKET_EVENTS.SEND_MESSAGE, {
      //   roomId: String(roomId),
      //   message: text,
      //   image: image, // ✅ ADD HERE ALSO
      //   messageId,
      //   replyTo,
      // });
      console.log('Emitting send_message with payload:', payloadToSend);
      activeSocket.emit('send_message', payloadToSend);

      setTimeout(() => {
        setMessages(prev =>
          prev.map(msg =>
            msg.id === messageId && msg.status === 'sending'
              ? { ...msg, status: 'sent' }
              : msg,
          ),
        );
      }, 500);
    },
    [roomId, userId, socket, astrologerId, replyTo],
  );

  // Reply press handler
  // const handleReplyPress = useCallback(
  //   (message: ChatMessage) => {
  //     setReplyTo({
  //       sender: message.sender === 'user' ? 'You' : astrologerName,
  //       message: message.text,
  //       image: null,
  //     });
  //   },
  //   [astrologerName],
  // );
  const handleReplyPress = useCallback(
    (message: ChatMessage) => {
      setReplyTo({
        sender: message.sender === 'user' ? 'You' : astrologerName,
        message: message.text,
        image: message.image || null, // 🔥 IMPORTANT (image reply fix)
      });
    },
    [astrologerName],
  );

  return {
    messages,
    inputText,
    setInputText,
    replyTo,
    setReplyTo,
    isTyping,
    setIsTyping,
    addMessage,
    mergeHistory,
    clearMessages,
    sendMessage,
    handleInputChange,
    handleReplyPress,
  };
};
