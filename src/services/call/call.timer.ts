import {AppState, AppStateStatus} from 'react-native';
import {useCallStore} from './call.store';
import {
  logRecovery,
  TIMER_SYNC_TOLERANCE_MS,
} from '../session/recovery.utils';

class CallTimerService {
  private static instance: CallTimerService | null = null;
  private intervalId: NodeJS.Timeout | null = null;
  private endTimestamp: number | null = null;
  private isRunningFlag: boolean = false;
  private appStateSubscription: {remove: () => void} | null = null;
  // Set once the backend has confirmed this session's deadline.
  private sessionId: string | null = null;
  private onExpire: (() => void) | null = null;
  private expiredSessionId: string | null = null;

  private constructor() {}

  static getInstance(): CallTimerService {
    if (!CallTimerService.instance) {
      CallTimerService.instance = new CallTimerService();
    }
    return CallTimerService.instance;
  }

  private computeRemaining(): number {
    if (this.endTimestamp === null) {
      return 0;
    }
    return Math.max(
      0,
      Math.ceil((this.endTimestamp - Date.now()) / 1000),
    );
  }

  private syncRemaining(): number {
    const remaining = this.computeRemaining();
    useCallStore.getState().setCallDurationRemaining(remaining);
    return remaining;
  }

  private clearForegroundInterval(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunningFlag = false;
  }

  private startForegroundInterval(): void {
    this.clearForegroundInterval();
    this.isRunningFlag = true;

    this.intervalId = setInterval(() => {
      if (this.endTimestamp === null) {
        this.clearForegroundInterval();
        return;
      }

      const remaining = this.syncRemaining();
      if (remaining <= 0) {
        useCallStore.getState().setCallDurationRemaining(0);
        this.clearForegroundInterval();
        this.removeAppStateListener();
        this.notifyExpired();
      }
    }, 1000);
  }

  private handleAppStateChange = (nextAppState: AppStateStatus): void => {
    if (nextAppState !== 'active' || this.endTimestamp === null) {
      return;
    }

    if (!this.sessionId && useCallStore.getState().status !== 'connected') {
      return;
    }

    console.log('[CallTimer] App returned to foreground — recalculating remaining');

    const remaining = this.syncRemaining();

    if (remaining <= 0) {
      useCallStore.getState().setCallDurationRemaining(0);
      this.clearForegroundInterval();
      this.removeAppStateListener();
      this.notifyExpired();
      return;
    }

    this.startForegroundInterval();
  };

  private ensureAppStateListener(): void {
    if (this.appStateSubscription) {
      return;
    }
    this.appStateSubscription = AppState.addEventListener(
      'change',
      this.handleAppStateChange,
    );
  }

  private removeAppStateListener(): void {
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
  }

  private notifyExpired(): void {
    const sessionId = this.sessionId;
    if (!sessionId || this.expiredSessionId === sessionId) {
      return;
    }
    this.expiredSessionId = sessionId;
    logRecovery('TIMER_RECOVERY', 'FINISHED', {type: 'CALL', sessionId});
    this.onExpire?.();
  }

  /** Starts or corrects the countdown owned by a backend session. */
  syncCountdown(sessionId: string, endsAt: number, onExpire: () => void): void {
    if (this.expiredSessionId === sessionId) {
      return;
    }
    const isSameTimer =
      this.sessionId === sessionId && this.endTimestamp !== null;
    const keepCurrent =
      isSameTimer &&
      Math.abs((this.endTimestamp as number) - endsAt) <=
        TIMER_SYNC_TOLERANCE_MS;

    this.sessionId = sessionId;
    this.onExpire = onExpire;
    if (!keepCurrent) {
      this.endTimestamp = endsAt;
    }

    const remaining = this.syncRemaining();
    logRecovery('TIMER_RECOVERY', isSameTimer ? 'SYNCED' : 'INITIALIZED', {
      type: 'CALL',
      sessionId,
      remainingSeconds: remaining,
    });

    if (remaining <= 0) {
      this.clearForegroundInterval();
      this.removeAppStateListener();
      this.notifyExpired();
      return;
    }
    if (!this.isRunning()) {
      this.startForegroundInterval();
    }
    this.ensureAppStateListener();
  }

  isSessionManaged(): boolean {
    return this.sessionId !== null;
  }

  startCountdown(seconds: number): void {
    if (this.sessionId) {
      // The backend deadline outlives screen remounts and renegotiation.
      return;
    }
    if (this.endTimestamp !== null && this.intervalId !== null) {
      console.log('[CallTimer] already running');
      return;
    }

    this.clearForegroundInterval();
    this.removeAppStateListener();

    if (seconds <= 0) {
      this.endTimestamp = null;
      useCallStore.getState().setCallDurationRemaining(0);
      return;
    }

    this.endTimestamp = Date.now() + seconds * 1000;
    console.log('[CallTimer] start', {seconds, endTimestamp: this.endTimestamp});

    this.syncRemaining();
    this.startForegroundInterval();
    this.ensureAppStateListener();
  }

  stopCountdown(): void {
    this.clearForegroundInterval();
    this.removeAppStateListener();
    this.endTimestamp = null;
    this.sessionId = null;
    this.onExpire = null;
    console.log('[CallTimer] stop');
  }

  resetCountdown(): void {
    this.stopCountdown();
    useCallStore.getState().setCallDurationRemaining(0);
    console.log('[CallTimer] cleanup');
  }

  isRunning(): boolean {
    return this.isRunningFlag && this.intervalId !== null;
  }

  forceCleanup(): void {
    this.stopCountdown();
    useCallStore.getState().setCallDurationRemaining(0);
  }
}

export const callTimerService = CallTimerService.getInstance();

export const useCallTimer = () => {
  const startCountdown = (seconds: number) =>
    callTimerService.startCountdown(seconds);
  const stopCountdown = () => callTimerService.stopCountdown();
  const resetCountdown = () => callTimerService.resetCountdown();
  const isRunning = callTimerService.isRunning();

  return {
    startCountdown,
    stopCountdown,
    resetCountdown,
    isRunning,
  };
};
