import {AppEventsLogger} from 'react-native-fbsdk-next';

/**
 * Thin Meta (Facebook) App Events helpers for DhwaniAstro.
 * Failures are swallowed so Meta never breaks app flows.
 */

const META_EVENTS = {
  COMPLETE_LOGIN: 'fb_mobile_complete_login',
  PURCHASE: 'fb_mobile_purchase',
  CONSULTATION_STARTED: 'consultation_started',
} as const;

/** Dedupe consultation_started for the same room/type within a short window. */
let lastConsultationKey = '';
let lastConsultationAt = 0;

function safeLog(
  action: () => void,
  label: string,
): void {
  try {
    action();
  } catch (error) {
    if (__DEV__) {
      const message =
        error instanceof Error ? error.message : 'Unknown Meta App Events error';
      console.warn(`[MetaAppEvents] ${label} failed:`, message);
    }
  }
}

/**
 * fb_mobile_complete_login — only after successful authentication.
 */
export function logMetaCompleteLogin(
  method: 'phone' | 'google' | 'apple' | 'guest' | string,
): void {
  safeLog(() => {
    AppEventsLogger.logEvent(META_EVENTS.COMPLETE_LOGIN, {
      fb_registration_method: method,
      login_method: method,
    });
  }, META_EVENTS.COMPLETE_LOGIN);
}

/**
 * fb_mobile_purchase — only after confirmed wallet recharge success.
 * Uses valueToSum + fb_currency per Meta App Events conventions.
 */
export function logMetaWalletPurchase(amount: number): void {
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) {
    return;
  }

  safeLog(() => {
    AppEventsLogger.logEvent(META_EVENTS.PURCHASE, value, {
      fb_currency: 'INR',
    });
  }, META_EVENTS.PURCHASE);
}

/**
 * consultation_started — when chat/call consultation actually starts.
 */
export function logMetaConsultationStarted(
  consultationType: 'chat' | 'call',
  astrologerId?: string,
  roomId?: string,
): void {
  const key = `${consultationType}:${roomId || ''}:${astrologerId || ''}`;
  const now = Date.now();
  if (key === lastConsultationKey && now - lastConsultationAt < 5000) {
    return;
  }
  lastConsultationKey = key;
  lastConsultationAt = now;

  const params: {[key: string]: string | number} = {
    consultation_type: consultationType,
  };
  if (astrologerId) {
    params.astrologer_id = String(astrologerId).slice(0, 100);
  }
  if (roomId) {
    params.room_id = String(roomId).slice(0, 100);
  }

  safeLog(() => {
    AppEventsLogger.logEvent(META_EVENTS.CONSULTATION_STARTED, params);
  }, META_EVENTS.CONSULTATION_STARTED);
}
