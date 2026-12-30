import {useEffect} from 'react';
import {AppState} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {useAuthStore} from '../stores/auth.store';
import {
  detachActiveSessionRecovery,
  recoverActiveSession,
  resetActiveSessionRecovery,
  startActiveSessionRecovery,
} from '../services/session/activeSessionRecovery';

let lastUserId: string | null = null;

/** Runs active chat/call recovery for the signed-in user. */
export const useActiveSessionRecovery = (enabled: boolean) => {
  const userId = useAuthStore(state =>
    state.isAuthenticated &&
    !state.isGuest &&
    !state.isInitializing &&
    state.accessToken &&
    state.user?.id
      ? String(state.user.id)
      : null,
  );

  useEffect(() => {
    if (lastUserId && lastUserId !== userId) {
      resetActiveSessionRecovery();
    }
    lastUserId = userId;
  }, [userId]);

  useEffect(() => {
    if (!enabled || !userId) {
      return;
    }
    startActiveSessionRecovery();

    // Ignore iOS 'inactive' blips such as permission prompts.
    let wasBackgrounded = AppState.currentState === 'background';
    const appState = AppState.addEventListener('change', next => {
      if (next === 'background') {
        wasBackgrounded = true;
      } else if (next === 'active' && wasBackgrounded) {
        wasBackgrounded = false;
        recoverActiveSession('foreground');
      }
    });

    let lastNetwork: string | null = null;
    const stopNetInfo = NetInfo.addEventListener(state => {
      const network =
        state.isConnected && state.isInternetReachable !== false
          ? state.type
          : 'offline';
      const previous = lastNetwork;
      lastNetwork = network;
      if (previous && previous !== network && network !== 'offline') {
        recoverActiveSession('reconnect');
      }
    });

    return () => {
      appState.remove();
      stopNetInfo();
      detachActiveSessionRecovery();
    };
  }, [enabled, userId]);
};
