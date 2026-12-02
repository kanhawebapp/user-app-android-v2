import React, { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './src/theme';
import { ToastProvider } from './src/context/ToastContext';
import { ErrorBoundary, AppContent } from './src/components';
import type { Mode } from './src/theme/colors';
import OneSignalService from './src/services/notifications/OneSignalService';
import InternetProvider from './src/components/NoInternet/InternetProvider';
import { initializeMetaAppEvents } from './src/services/meta/initializeMetaAppEvents';
import AnalyticsService from './src/services/analytics/AnalyticsService';

const App: React.FC = () => {
  const [themeMode] = useState<Mode>('light');
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    // Meta failures must not block OneSignal. initializeMetaAppEvents also
    // swallows sync/async failures; this try/catch keeps OneSignal independent.
    try {
      initializeMetaAppEvents();
    } catch {
      // Non-fatal: OneSignal init below must still run.
    }
    OneSignalService.init();
    AnalyticsService.logAppOpen();
  }, []);

  useEffect(() => {
    const onChange = (nextState: AppStateStatus) => {
      const prev = appStateRef.current;
      if (
        prev.match(/inactive|background/) &&
        nextState === 'active'
      ) {
        AnalyticsService.logAppForeground();
      } else if (
        prev === 'active' &&
        nextState.match(/inactive|background/)
      ) {
        AnalyticsService.logAppBackground();
      }
      appStateRef.current = nextState;
    };

    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider mode={themeMode}>
        <ToastProvider>
          <ErrorBoundary>
            <InternetProvider>
              <AppContent />
            </InternetProvider>
          </ErrorBoundary>
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
};

export default App;
