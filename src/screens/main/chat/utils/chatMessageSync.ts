import {ChatRoomMessage} from '../../../../services/api/chatMessage/chat-messages.types';
import {ChatMessage, ReplyToData} from '../types';

const GREETING_ID_PREFIX = 'greeting-';

/**
 * Accepts ISO timestamps and the "hh:mm:ss AM/PM" strings sent by
 * send_message (interpreted as today, device local time).
 */
export const parseMessageTime = (timeStr?: string | null): Date => {
  if (!timeStr) {
    return new Date();
  }

  if (timeStr.includes('T')) {
    const parsed = new Date(timeStr);
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  const now = new Date();
  const [time, rawModifier] = timeStr.split(' ');
  const modifier = rawModifier?.toUpperCase();

  if (!time || !modifier) {
    return new Date();
  }

  let [hours, minutes, seconds] = time.split(':').map(Number);

  if (modifier === 'PM' && hours !== 12) {
    hours += 12;
  }
  if (modifier === 'AM' && hours === 12) {
    hours = 0;
  }

  const parsed = new Date(now);
  parsed.setHours(hours || 0);
  parsed.setMinutes(minutes || 0);
  parsed.setSeconds(seconds || 0);

  return parsed;
};

const normalizeReplyTo = (replyTo: unknown): ReplyToData | null => {
  if (!replyTo) {
    return null;
  }

  let value: unknown = replyTo;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return {sender: '', message: value as string, image: null};
    }
  }

  if (typeof value !== 'object' || value === null) {
    return null;
  }

  const reply = value as Partial<ReplyToData>;
  if (!reply.message && !reply.image) {
    return null;
  }

  return {
    sender: reply.sender || '',
    message: reply.message || '',
    image: reply.image || null,
  };
};

export const mapRoomMessageToChatMessage = (
  item: ChatRoomMessage,
): ChatMessage | null => {
  if (!item?.msg_id) {
    return null;
  }

  const text = typeof item.message === 'string' ? item.message : '';
  const image = item.image || null;
  if (!text && !image) {
    return null;
  }

  // Same shape as messages built from receive_message in useChatSocket.
  return {
    id: String(item.msg_id),
    text,
    image,
    sender: item.sender === 'user' ? 'user' : 'astrologer',
    timestamp: parseMessageTime(item.time),
    read: item.sender === 'astrologer',
    isLiked: false,
    status: 'delivered',
    replyTo: normalizeReplyTo(item.replyTo),
  };
};

/**
 * Adds server history to the current list without dropping anything already
 * shown (socket messages, optimistic sends without a server echo, greetings).
 * Existing entries win on msg_id collisions. Ordering uses the server time
 * when known, so device clock skew does not reorder confirmed messages;
 * equal times keep their current relative order.
 */
export const mergeHistoryMessages = (
  current: ChatMessage[],
  history: ChatMessage[],
): ChatMessage[] => {
  const serverTimeById = new Map<string, number>();
  history.forEach(msg => serverTimeById.set(msg.id, msg.timestamp.getTime()));

  const knownIds = new Set(current.map(msg => msg.id));
  const additions: ChatMessage[] = [];
  history.forEach(msg => {
    if (!knownIds.has(msg.id)) {
      knownIds.add(msg.id);
      additions.push(msg);
    }
  });

  // A local message found in server history has reached the server.
  const needsConfirmation = (msg: ChatMessage) =>
    (msg.status === 'sending' || msg.status === 'sent') &&
    serverTimeById.has(msg.id);
  if (current.some(needsConfirmation)) {
    current = current.map(msg =>
      needsConfirmation(msg) ? {...msg, status: 'delivered' as const} : msg,
    );
  }

  if (additions.length === 0) {
    return current;
  }

  const sortKey = (msg: ChatMessage): number => {
    if (msg.id.startsWith(GREETING_ID_PREFIX)) {
      return Number.NEGATIVE_INFINITY;
    }
    const time = serverTimeById.get(msg.id) ?? msg.timestamp.getTime();
    return isNaN(time) ? Number.POSITIVE_INFINITY : time;
  };

  return [...current, ...additions]
    .map((msg, index) => ({msg, index, key: sortKey(msg)}))
    .sort((a, b) => (a.key === b.key ? a.index - b.index : a.key - b.key))
    .map(entry => entry.msg);
};
