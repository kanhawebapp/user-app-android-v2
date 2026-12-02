import {
  getAnalytics,
  setUserId,
  setUserProperties,
  logEvent,
} from '@react-native-firebase/analytics';
import {AnalyticsEvents} from './analytics.events';

const getAnalyticsInstance = () => getAnalytics();

const SENSITIVE_KEYS = new Set([
  'phone',
  'email',
  'password',
  'otp',
  'token',
  'accessToken',
  'refreshToken',
  'dob',
  'dateOfBirth',
  'birthTime',
  'card',
  'cvv',
  'pan',
  'name',
  'userName',
  'fullName',
]);

const sanitizeParams = (
  params: Record<string, unknown> = {},
): Record<string, string | number | boolean> => {
  const sanitized: Record<string, string | number | boolean> = {};

  Object.entries(params).forEach(([key, value]) => {
    if (SENSITIVE_KEYS.has(key)) {
      return;
    }
    if (value === undefined || value === null) {
      return;
    }
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      sanitized[key] = typeof value === 'string' ? value.slice(0, 100) : value;
    }
  });

  return sanitized;
};

class AnalyticsService {
  static async setUser(userId: string | null) {
    try {
      if (!userId) {
        return;
      }
      const analytics = getAnalyticsInstance();
      await setUserId(analytics, userId);
    } catch (error) {
      console.log('Analytics setUser Error:', error);
    }
  }

  static async clearUser() {
    try {
      const analytics = getAnalyticsInstance();
      await setUserId(analytics, null);
    } catch (error) {
      console.log('Analytics clearUser Error:', error);
    }
  }

  static async setUserProperties(properties: {[key: string]: string | null}) {
    try {
      const analytics = getAnalyticsInstance();
      await setUserProperties(analytics, sanitizeParams(properties) as any);
    } catch (error) {
      console.log('Analytics setUserProperties Error:', error);
    }
  }

  static async logEvent(
    eventName: string,
    params: Record<string, unknown> = {},
  ) {
    try {
      const analytics = getAnalyticsInstance();
      await logEvent(analytics, eventName, sanitizeParams(params));
      console.log(`📊 Analytics Event: ${eventName}`, sanitizeParams(params));
    } catch (error) {
      console.log('Analytics Error:', error);
    }
  }

  static async logScreen(screenName: string) {
    try {
      const analytics = getAnalyticsInstance();
      await logEvent(analytics, AnalyticsEvents.SCREEN_VIEW, {
        firebase_screen: screenName,
        firebase_screen_class: screenName,
        screen_name: screenName,
      });
    } catch (error) {
      console.log('Screen Tracking Error:', error);
    }
  }

  static async logPurchase(
    amount: number,
    params: Record<string, unknown> = {},
  ) {
    try {
      const analytics = getAnalyticsInstance();
      await logEvent(analytics, 'purchase', {
        currency: 'INR',
        value: amount,
        ...sanitizeParams(params),
      });
    } catch (error) {
      console.log('Purchase Tracking Error:', error);
    }
  }

  // ---- Journey helpers (thin wrappers; never throw) ----

  static logAppOpen() {
    return this.logEvent(AnalyticsEvents.APP_SESSION_START);
  }

  static logAppForeground() {
    return this.logEvent(AnalyticsEvents.APP_FOREGROUND);
  }

  static logAppBackground() {
    return this.logEvent(AnalyticsEvents.APP_BACKGROUND);
  }

  static logLoginSuccess(method: 'otp' | 'guest' | 'signup' = 'otp') {
    return this.logEvent(
      method === 'guest'
        ? AnalyticsEvents.GUEST_LOGIN
        : AnalyticsEvents.LOGIN_SUCCESS,
      {method},
    );
  }

  static logLoginFailed(reason?: string) {
    return this.logEvent(AnalyticsEvents.LOGIN_FAILED, {
      reason: reason || 'unknown',
    });
  }

  static logLogout() {
    return this.logEvent(AnalyticsEvents.LOGOUT);
  }

  static logAstrologerSearch(queryLength: number) {
    return this.logEvent(AnalyticsEvents.ASTROLOGER_SEARCH, {
      query_length: queryLength,
    });
  }

  static logAstrologerProfileView(astrologerId?: string) {
    return this.logEvent(AnalyticsEvents.ASTROLOGER_PROFILE_VIEW, {
      astrologer_id: astrologerId || '',
    });
  }

  static logFollow(astrologerId: string, action: 'follow' | 'unfollow') {
    return this.logEvent(
      action === 'follow'
        ? AnalyticsEvents.ASTROLOGER_FOLLOW
        : AnalyticsEvents.ASTROLOGER_UNFOLLOW,
      {astrologer_id: astrologerId},
    );
  }

  static logConsultationRequest(
    serviceType: 'chat' | 'call',
    astrologerId?: string,
  ) {
    return this.logEvent(AnalyticsEvents.CONSULTATION_REQUEST, {
      service_type: serviceType,
      astrologer_id: astrologerId || '',
    });
  }

  static logConsultationRequestFailed(
    serviceType: 'chat' | 'call',
    reason?: string,
  ) {
    return this.logEvent(AnalyticsEvents.CONSULTATION_REQUEST_FAILED, {
      service_type: serviceType,
      reason: reason || 'unknown',
    });
  }

  static logConsultationRejected(
    serviceType: 'chat' | 'call',
    reason?: string,
  ) {
    return this.logEvent(AnalyticsEvents.CONSULTATION_REJECTED, {
      service_type: serviceType,
      reason: reason || 'rejected',
    });
  }

  static logWalletInsufficient(context?: string) {
    return this.logEvent(AnalyticsEvents.WALLET_INSUFFICIENT, {
      context: context || 'unknown',
    });
  }

  static logPaymentCancelled(
    paymentType: 'recharge' | 'puja' | 'service' | 'other',
  ) {
    return this.logEvent(AnalyticsEvents.PAYMENT_CANCELLED, {
      payment_type: paymentType,
    });
  }

  static logChatStarted(astrologerId?: string, roomId?: string) {
    return this.logEvent(AnalyticsEvents.CHAT_STARTED, {
      astrologer_id: astrologerId || '',
      room_id: roomId || '',
    });
  }

  static logChatCompleted(astrologerId?: string, roomId?: string) {
    return this.logEvent(AnalyticsEvents.CHAT_COMPLETED, {
      astrologer_id: astrologerId || '',
      room_id: roomId || '',
    });
  }

  static logCallStarted(astrologerId?: string, roomId?: string) {
    return this.logEvent(AnalyticsEvents.CALL_STARTED, {
      service_type: 'audio',
      astrologer_id: astrologerId || '',
      room_id: roomId || '',
    });
  }

  static logCallEnded(astrologerId?: string, roomId?: string) {
    return this.logEvent(AnalyticsEvents.CALL_ENDED, {
      service_type: 'audio',
      astrologer_id: astrologerId || '',
      room_id: roomId || '',
    });
  }

  static logPaymentSuccess(
    paymentType: 'recharge' | 'puja' | 'service' | 'other',
    amount?: number,
    extra: Record<string, unknown> = {},
  ) {
    const event =
      paymentType === 'recharge'
        ? AnalyticsEvents.WALLET_RECHARGE_SUCCESS
        : paymentType === 'puja'
          ? AnalyticsEvents.PUJA_PAYMENT_SUCCESS
          : AnalyticsEvents.PAYMENT_SUCCESS;

    return this.logEvent(event, {
      payment_type: paymentType,
      amount: amount ?? 0,
      currency: 'INR',
      ...extra,
    });
  }

  static logPaymentFailed(
    paymentType: 'recharge' | 'puja' | 'service' | 'other',
    reason?: string,
  ) {
    const event =
      paymentType === 'recharge'
        ? AnalyticsEvents.WALLET_RECHARGE_FAILED
        : paymentType === 'puja'
          ? AnalyticsEvents.PUJA_PAYMENT_FAILED
          : AnalyticsEvents.PAYMENT_FAILED;

    return this.logEvent(event, {
      payment_type: paymentType,
      reason: reason || 'unknown',
    });
  }

  static logPujaDetailsView(pujaId?: string) {
    return this.logEvent(AnalyticsEvents.PUJA_DETAILS_VIEW, {
      puja_id: pujaId || '',
    });
  }

  static logPujaBookingStarted(pujaId?: string, bookingId?: string) {
    return this.logEvent(AnalyticsEvents.PUJA_BOOKING_STARTED, {
      puja_id: pujaId || '',
      booking_id: bookingId || '',
    });
  }

  static logLiveJoin(sessionId?: string) {
    return this.logEvent(AnalyticsEvents.LIVE_JOIN, {
      session_id: sessionId || '',
    });
  }

  static logLiveLeave(sessionId?: string) {
    return this.logEvent(AnalyticsEvents.LIVE_LEAVE, {
      session_id: sessionId || '',
    });
  }
}

export default AnalyticsService;
