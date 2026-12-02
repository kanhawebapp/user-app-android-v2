/**
 * Central Firebase Analytics event names for DhwaniAstro user journeys.
 * Keep names snake_case and GA4-friendly (max 40 chars).
 */
export const AnalyticsEvents = {
  // Avoid reserved GA4 name `app_open` (auto-collected by Firebase).
  APP_SESSION_START: 'app_session_start',
  APP_FOREGROUND: 'app_foreground',
  APP_BACKGROUND: 'app_background',

  LOGIN_SUCCESS: 'login_success',
  LOGIN_FAILED: 'login_failed',
  GUEST_LOGIN: 'guest_login',
  LOGOUT: 'logout',

  SCREEN_VIEW: 'screen_view',

  ASTROLOGER_SEARCH: 'astrologer_search',
  ASTROLOGER_PROFILE_VIEW: 'astrologer_profile_view',
  ASTROLOGER_FOLLOW: 'astrologer_follow',
  ASTROLOGER_UNFOLLOW: 'astrologer_unfollow',

  CONSULTATION_REQUEST: 'consultation_request',
  CONSULTATION_REQUEST_FAILED: 'consultation_request_failed',
  CONSULTATION_REJECTED: 'consultation_rejected',

  CHAT_STARTED: 'chat_started',
  CHAT_COMPLETED: 'chat_completed',

  CALL_STARTED: 'call_started',
  CALL_ENDED: 'call_ended',

  WALLET_RECHARGE_SUCCESS: 'wallet_recharge_success',
  WALLET_RECHARGE_FAILED: 'wallet_recharge_failed',
  WALLET_INSUFFICIENT: 'wallet_insufficient',
  PAYMENT_SUCCESS: 'payment_success',
  PAYMENT_FAILED: 'payment_failed',
  PAYMENT_CANCELLED: 'payment_cancelled',

  PUJA_DETAILS_VIEW: 'puja_details_view',
  PUJA_BOOKING_STARTED: 'puja_booking_started',
  PUJA_PAYMENT_SUCCESS: 'puja_payment_success',
  PUJA_PAYMENT_FAILED: 'puja_payment_failed',

  LIVE_JOIN: 'live_join',
  LIVE_LEAVE: 'live_leave',
  GIFT_RECHARGE_SUCCESS: 'gift_recharge_success',
  GIFT_RECHARGE_FAILED: 'gift_recharge_failed',
} as const;

export type AnalyticsEventName =
  (typeof AnalyticsEvents)[keyof typeof AnalyticsEvents];
