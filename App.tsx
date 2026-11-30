import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './src/theme';
import { ToastProvider } from './src/context/ToastContext';
import { ErrorBoundary, AppContent } from './src/components';
import type { Mode } from './src/theme/colors';
import OneSignalService from './src/services/notifications/OneSignalService';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import InternetProvider from './src/components/NoInternet/InternetProvider';
import { initializeMetaAppEvents } from './src/services/meta/initializeMetaAppEvents';

const App: React.FC = () => {
  const [themeMode] = useState<Mode>('light');

  useEffect(() => {
    // Meta failures must not block OneSignal. initializeMetaAppEvents also
    // swallows sync/async failures; this try/catch keeps OneSignal independent.
    try {
      initializeMetaAppEvents();
    } catch {
      // Non-fatal: OneSignal init below must still run.
    }
    OneSignalService.init();
  }, []);

  const analytics = getAnalytics();

  useEffect(() => {
    const testAnalytics = async () => {
      try {
        await logEvent(analytics, 'app_test_open');
        // console.log('Analytics event sent');

      } catch (error) {
        console.log('Analytics error:', error);
      }
    };

    testAnalytics();
  }, [analytics]);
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
