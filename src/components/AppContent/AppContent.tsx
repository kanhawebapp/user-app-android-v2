import React, {useEffect, useState, Suspense, lazy} from 'react';
import {View, StatusBar, StyleSheet, ActivityIndicator} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {NavigationContainer, useNavigation} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {colors, typography, useTheme} from '../../theme';
import {useAuthStore, useAppStore} from '../../stores';
import {loggingService} from '../../services/logging';
import {NetworkStatus} from '../NetworkStatus';
import {SplashScreen, SplashScreenVariant} from '../SplashScreen';
import {useToast} from '../../context/ToastContext';
import {MainNavigator} from '../../screens/main';
import SkeletonLoader from '../SkeletonLoader';
import {QueueBubble} from '../QueueBubble';
import {UpdateReadyModal} from '../Modal';
import {useInAppUpdate} from '../../hooks/useInAppUpdate';
import {setNavigator} from '../../services/navigation/NavigationService';
import {useCallStore} from '../../services/call/call.store';
import {useChatStore} from '../../services/chat/chat.store';
import {useActiveSessionRecovery} from '../../hooks/useActiveSessionRecovery';

const PrivacyPolicyScreen = lazy(() =>
  import('../../screens/legal/PrivacyPolicyScreen').then(module => ({
    default: module.default,
  })),
);
const TermsOfServiceScreen = lazy(() =>
  import('../../screens/legal/TermsOfServiceScreen').then(module => ({
    default: module.default,
  })),
);
const AstrologerListScreen = lazy(() =>
  import('../../screens/main/recomandedAstrologer/AstrologerListScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

// Loading fallback component for lazy-loaded screens
const LoadingFallback: React.FC = () => (
  <View style={styles.loadingContainer}>
    <ActivityIndicator size="large" color={colors.primary.main} />
  </View>
);

// Import animation configurations
import {getAnimationConfigForScreen} from '../../navigation/AnimatedNavigator/animatedNavigator.constants';
import LoginScreen from '../../screens/auth/LoginScreen';
import SignupScreen from '../../screens/auth/SignupScreen';

const CallScreen = lazy(() =>
  import('../../screens/main/call').then(module => ({
    default: module.CallScreen,
  })),
);

const MuhurtaDetailsScreen = lazy(() =>
  import('../../features/free-services/screens/MuhurtaDetailsScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const PanchangDetailsScreen = lazy(() =>
  import('../../features/free-services/screens/PanchangDetailsScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const KundliCardsScreen = lazy(() =>
  import('../../features/free-services/screens/KundliCardsScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const BirthChartScreen = lazy(() =>
  import('../../features/free-services/screens/BirthChartScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const GeneralLifePredictionScreen = lazy(() =>
  import(
    '../../features/free-services/screens/GeneralLifePredictionScreen'
  ).then(module => ({
    default: module.default,
  })),
);

const NumerologyScreen = lazy(() =>
  import('../../features/free-services/screens/NumerologyScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const MyDayTodayScreen = lazy(() =>
  import('../../features/free-services/screens/MyDayTodayScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const NakshatraPredictionScreen = lazy(() =>
  import('../../features/free-services/screens/NakshatraPredictionScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const AscendantReportScreen = lazy(() =>
  import('../../features/free-services/screens/AscendantReportScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const KundliDoshaScreen = lazy(() =>
  import('../../features/free-services/screens/KundliDoshaScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const ManglikDoshaScreen = lazy(() =>
  import('../../features/free-services/screens/ManglikDoshaScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const KalsarpaDoshaScreen = lazy(() =>
  import('../../features/free-services/screens/KalsarpaDoshaScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const PitraDoshaScreen = lazy(() =>
  import('../../features/free-services/screens/PitraDoshaScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const SadeSatiScreen = lazy(() =>
  import('../../features/free-services/screens/SadeSatiScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const SuggestionCalculatorScreen = lazy(() =>
  import(
    '../../features/free-services/screens/SuggestionCalculatorScreen'
  ).then(module => ({
    default: module.default,
  })),
);

const LalKitabScreen = lazy(() =>
  import('../../features/free-services/screens/LalKitabScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const DashaScreen = lazy(() =>
  import('../../features/free-services/screens/DashaScreen').then(module => ({
    default: module.default,
  })),
);

const MatchMakingScreen = lazy(() =>
  import('../../features/free-services/screens/MatchMakingScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const MatchMakingReportScreen = lazy(() =>
  import('../../features/free-services/screens/MatchMakingReportScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const HoroscopeScreen = lazy(() =>
  import('../../features/horoscope/screens/ZodiacSelectionScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const HoroscopeDetailsScreen = lazy(() =>
  import('../../features/horoscope/screens/HoroscopeDetailsScreen').then(
    module => ({
      default: module.default,
    }),
  ),
);

const PaymentScreenKundali = lazy(
  () => import('../../features/astro-insights/PaymentScreenKundali'),
);

const AstrologyReportDetailsScreen = lazy(
  () => import('../../features/astro-insights/AstrologyReportDetailsScreen'),
);

const AllAstrologyReportsScreen = lazy(
  () => import('../../features/astro-insights/AllAstrologyReportsScreen'),
);

const PujaServiceDetailsScreen = lazy(() =>
  import('../../screens/main/puja/PujaServiceDetailsScreen').then(module => ({
    default: module.default,
  })),
);

// Create stack navigator for animated transitions
const Stack = createNativeStackNavigator();

// Splash screen variants for onboarding
const ONBOARDING_VARIANTS: SplashScreenVariant[] = [
  'onboarding1',
  'onboarding2',
];
const HAS_SEEN_ONBOARDING2_KEY = 'hasSeenOnboarding2';

const persistHasSeenOnboarding2 = async () => {
  await AsyncStorage.setItem(HAS_SEEN_ONBOARDING2_KEY, 'true');
};

// Screen names for navigation
export type RootStackParamList = {
  Login: undefined;
  Signup: undefined;
  Terms: undefined;
  Privacy: undefined;
  Main: undefined;
  Call: {
    callId: string;
    participant: {
      id: string;
      name: string;
      image?: string;
    };
    isIncoming?: boolean;
  };
  Horoscope: undefined;
  HoroscopeDetails: {zodiacName?: string};
  AllAstrologyReports: undefined;
  PaymentScreenKundali: {
    booking: import('../../features/astro-insights/kundaliBooking').KundaliBooking;
  };
  AstrologyReportDetails: {
    productId: import('../../features/astro-insights/products').KundaliProduct['id'];
  };
  PujaServiceDetails: {slug: string};
  KundliCards: {
    result?: any;
    serviceTitle?: string;
  };
  BirthChart: {
    result?: any;
    serviceTitle?: string;
  };
  GeneralLifePrediction: {
    result?: any;
    serviceTitle?: string;
  };
  Numerology: {
    result?: any;
    serviceTitle?: string;
  };
  MyDayToday: {
    result?: any;
    serviceTitle?: string;
  };
  NakshatraPrediction: {
    result?: any;
    serviceTitle?: string;
  };
  AscendantReport: {
    result?: any;
    serviceTitle?: string;
  };
  KundliDosha: {
    result?: any;
    serviceTitle?: string;
  };
  ManglikDosha: {
    result?: any;
    serviceTitle?: string;
  };
  KalsarpaDosha: {
    result?: any;
    serviceTitle?: string;
  };
  PitraDosha: {
    result?: any;
    serviceTitle?: string;
  };
  SadeSati: {
    result?: any;
    serviceTitle?: string;
  };
  SuggestionCalculator: {
    result?: any;
    calculatorKind?:
      | 'gem'
      | 'puja'
      | 'rudraksha'
      | 'lalkitab'
      | 'kp'
      | 'kaalsarp'
      | 'pitradosha'
      | 'sadhesati'
      | 'manglik';
    serviceTitle?: string;
  };
  LalKitab: {
    result?: any;
    serviceTitle?: string;
  };
  Dasha: {
    result?: any;
    serviceTitle?: string;
  };
  MatchMaking: undefined;
  MatchMakingReport: {
    payload?: import('../../services/api/astrologyApi/astrology.types').MatchMakingPayload;
    bundle?: import('../../features/free-services/utils/matchMaking').MatchMakingBundle;
  };
};

const AppContent: React.FC = () => {
  const {colors, mode} = useTheme();
  const {isInitializing, isAuthenticated} = useAuthStore();
  const {
    setSplashComplete,
    setAppReady,
    currentSplashIndex,
    setCurrentSplashIndex,
    onboardingCompleted,
    setOnboardingCompleted,
    isLoggedIn,
    setIsLoggedIn,
  } = useAppStore();
  const [showSplash, setShowSplash] = useState(true);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [onboardingCheckComplete, setOnboardingCheckComplete] = useState(false);
  const [hasSeenOnboarding2, setHasSeenOnboarding2] = useState(false);

  // Toast hook for showing welcome message
  const {showSuccess} = useToast();
  const {isUpdateReadyVisible, handleRestart} = useInAppUpdate({
    enabled: onboardingCompleted && hasInitialized && !showSplash,
  });

  const onboardingVariants: SplashScreenVariant[] = hasSeenOnboarding2
    ? ['onboarding1']
    : ONBOARDING_VARIANTS;

  // Get splash variant based on current index
  const getSplashVariant = (): SplashScreenVariant => {
    return onboardingVariants[currentSplashIndex] || 'onboarding1';
  };

  const completeOnboarding = () => {
    setOnboardingCompleted(true);
    setShowSplash(false);
  };

  // Handle next button press
  const handleNext = async () => {
    if (currentSplashIndex < onboardingVariants.length - 1) {
      setCurrentSplashIndex(currentSplashIndex + 1);
    } else {
      if (onboardingVariants[currentSplashIndex] === 'onboarding2') {
        await persistHasSeenOnboarding2();
      }
      completeOnboarding();
    }
  };

  // Handle continue button press
  const handleContinue = async () => {
    await persistHasSeenOnboarding2();
    completeOnboarding();
  };

  // Handle skip button press
  const handleSkip = async () => {
    await persistHasSeenOnboarding2();
    completeOnboarding();
  };

  useEffect(() => {
    let isMounted = true;

    const checkHasSeenOnboarding2 = async () => {
      try {
        const value = await AsyncStorage.getItem(HAS_SEEN_ONBOARDING2_KEY);
        if (isMounted) {
          setHasSeenOnboarding2(value === 'true');
        }
      } catch {
        if (isMounted) {
          setHasSeenOnboarding2(false);
        }
      } finally {
        if (isMounted) {
          setOnboardingCheckComplete(true);
        }
      }
    };

    checkHasSeenOnboarding2();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const initApp = async () => {
      try {
        loggingService.initialize();

        const authState = useAuthStore.getState();

        await authState.initialize();

        const updatedAuthState = useAuthStore.getState();
        loggingService.info('[App] Auth initialization complete', {
          isAuthenticated: updatedAuthState.isAuthenticated,
          hasUser: !!updatedAuthState.user,
          hasAccessToken: !!updatedAuthState.accessToken,
        });

        if (updatedAuthState.isAuthenticated) {
          setIsLoggedIn(true);
          // loggingService.info(
          //   '[App] User is authenticated, navigating to home',
          // );
        } else {
          loggingService.info(
            '[App] User is not authenticated, navigating to login',
          );
        }

        setHasInitialized(true);

        if (onboardingCompleted) {
          setTimeout(() => {
            setShowSplash(false);
            setSplashComplete(true);
            setAppReady(true);
          }, 500);
        }
      } catch (error) {
        loggingService.error('[App] Initialization failed', {error});
        setShowSplash(false);
        setSplashComplete(true);
        setAppReady(true);
      }
    };

    initApp();
  }, []);

  // Wait for the persisted onboarding2 flag before choosing a splash variant
  if (!onboardingCheckComplete) {
    return (
      <>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <View style={styles.splashGate} />
      </>
    );
  }

  // Show onboarding splash screens
  if (showSplash && !onboardingCompleted) {
    const currentVariant = getSplashVariant();
    const isLastScreen = currentSplashIndex === onboardingVariants.length - 1;

    return (
      <>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <SplashScreen
          variant={currentVariant}
          showTagline={true}
          onNext={handleNext}
          onContinue={handleContinue}
          isLastScreen={isLastScreen}
          showSkip={!isLastScreen}
          onSkip={handleSkip}
        />
      </>
    );
  }

  // Show main app with animated navigation after onboarding
  if (onboardingCompleted && hasInitialized) {
    return (
      <View style={styles.container}>
        <StatusBar
          barStyle={mode === 'dark' ? 'light-content' : 'dark-content'}
          backgroundColor={colors.background.primary}
        />
        <NetworkStatus />
        <AnimatedAppContent
          isLoggedIn={isLoggedIn}
          onLoginSuccess={() => {
            showSuccess('Welcome to Dhwani Astro!');
          }}
          onLogout={() => {
            setIsLoggedIn(false);
          }}
        />
        <UpdateReadyModal
          visible={isUpdateReadyVisible}
          onRestart={handleRestart}
        />
      </View>
    );
  }

  // Show loading while initializing
  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={mode === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background.primary}
      />
      <NetworkStatus />
      <SkeletonLoader />
    </View>
  );
};

/**
 * AnimatedAppContent - Wraps the main app content with animated navigation
 * Handles all screen transitions with smooth animations
 */
interface AnimatedAppContentProps {
  isLoggedIn: boolean;
  onLoginSuccess: () => void;
  onLogout: () => void;
}

const AnimatedAppContent: React.FC<AnimatedAppContentProps> = ({
  isLoggedIn,
  onLoginSuccess,
  onLogout,
}) => {
  const navigationRef = React.useRef(null);
  const [showAstrologerList, setShowAstrologerList] = useState(false);
  const callStatus = useCallStore(state => state.status);
  const shouldNavigateToCall = useCallStore(
    state => state.shouldNavigateToCall,
  );
  const participant = useCallStore(state => state.participant);
  const callId = useCallStore(state => state.callId);
  const hasNavigatedToCallRef = React.useRef(false);

  React.useEffect(() => {
    if (navigationRef.current) {
      setNavigator(navigationRef.current);
    }
  }, []);

  useActiveSessionRecovery(isLoggedIn);

  // A recovered session needs the main stack, which this overlay replaces.
  const needsMainStack = useChatStore(
    state => state.shouldNavigateToChat && !!state.activeSession,
  );
  const hasRecoveredCall = useCallStore(state => !!state.activeSession);
  React.useEffect(() => {
    if (needsMainStack || hasRecoveredCall) {
      setShowAstrologerList(false);
    }
  }, [needsMainStack, hasRecoveredCall]);

  // Navigate to CallScreen when global call queue resolves to calling
  React.useEffect(() => {
    if (
      callStatus === 'calling' &&
      shouldNavigateToCall &&
      participant &&
      !hasNavigatedToCallRef.current
    ) {
      hasNavigatedToCallRef.current = true;
      const navigation = navigationRef.current;
      if (navigation) {
        (navigation as any).navigate('Call', {
          callId: callId || `call_${Date.now()}`,
          participant: {
            id: participant.id,
            name: participant.name,
            image: participant.image,
          },
          isIncoming: false,
        });
        useCallStore.getState().setShouldNavigateToCall(false);
      }
    }
  }, [callStatus, shouldNavigateToCall, participant, callId]);

  // Reset navigation ref when returning to main flow
  React.useEffect(() => {
    if (
      callStatus === 'ended' ||
      callStatus === 'rejected' ||
      callStatus === 'idle'
    ) {
      hasNavigatedToCallRef.current = false;
    }
  }, [callStatus]);

  // Get screen options based on the current screen name
  const getScreenOptions = (screenName: string) => {
    const config = getAnimationConfigForScreen(screenName);
    return {
      animation: config.animation as any,
      animationDuration: config.duration,
      gestureEnabled: true,
      headerShown: false,
    };
  };

  if (isLoggedIn) {
    if (showAstrologerList) {
      return (
        <NavigationContainer ref={navigationRef}>
          <Suspense fallback={<LoadingFallback />}>
            <AstrologerListScreen onBack={() => setShowAstrologerList(false)} />
          </Suspense>
          <QueueBubble />
        </NavigationContainer>
      );
    }
    return (
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
          }}>
          <Stack.Screen
            name="Main"
            children={() => (
              <MainNavigator
                onLogout={onLogout}
                onNavigateToLogin={() => {}}
                onNavigateToSignup={() => {}}
                onNavigateToAstrologerList={() => setShowAstrologerList(true)}
                onNavigateToEditProfile={() => {}}
              />
            )}
          />
          <Stack.Screen name="Call" component={CallScreen} />
          <Stack.Screen
            name="MuhurtaDetails"
            component={MuhurtaDetailsScreen}
          />
          <Stack.Screen
            name="PanchangDetails"
            component={PanchangDetailsScreen}
          />
          <Stack.Screen name="KundliCards" component={KundliCardsScreen} />
          <Stack.Screen name="BirthChart" component={BirthChartScreen} />
          <Stack.Screen
            name="GeneralLifePrediction"
            component={GeneralLifePredictionScreen}
          />
          <Stack.Screen name="Numerology" component={NumerologyScreen} />
          <Stack.Screen name="MyDayToday" component={MyDayTodayScreen} />
          <Stack.Screen
            name="NakshatraPrediction"
            component={NakshatraPredictionScreen}
          />
          <Stack.Screen
            name="AscendantReport"
            component={AscendantReportScreen}
          />
          <Stack.Screen name="KundliDosha" component={KundliDoshaScreen} />
          <Stack.Screen name="ManglikDosha" component={ManglikDoshaScreen} />
          <Stack.Screen name="KalsarpaDosha" component={KalsarpaDoshaScreen} />
          <Stack.Screen name="PitraDosha" component={PitraDoshaScreen} />
          <Stack.Screen name="SadeSati" component={SadeSatiScreen} />
          <Stack.Screen
            name="SuggestionCalculator"
            component={SuggestionCalculatorScreen}
          />
          <Stack.Screen name="LalKitab" component={LalKitabScreen} />
          <Stack.Screen name="Dasha" component={DashaScreen} />
          <Stack.Screen name="MatchMaking" component={MatchMakingScreen} />
          <Stack.Screen
            name="MatchMakingReport"
            component={MatchMakingReportScreen}
          />
          <Stack.Screen name="Horoscope" component={HoroscopeScreen} />
          <Stack.Screen
            name="HoroscopeDetails"
            component={HoroscopeDetailsScreen}
          />
          <Stack.Screen
            name="PaymentScreenKundali"
            component={PaymentScreenKundali}
          />
          <Stack.Screen
            name="AstrologyReportDetails"
            component={AstrologyReportDetailsScreen}
          />
          <Stack.Screen
            name="AllAstrologyReports"
            component={AllAstrologyReportsScreen}
          />
          <Stack.Screen
            name="PujaServiceDetails"
            component={PujaServiceDetailsScreen}
          />
        </Stack.Navigator>
        <QueueBubble />
      </NavigationContainer>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
        }}>
        <Stack.Screen name="Login" options={getScreenOptions('Login')}>
          {() => (
            <Suspense fallback={<LoadingFallback />}>
              <LoginScreenWithNavigation onLoginSuccess={onLoginSuccess} />
            </Suspense>
          )}
        </Stack.Screen>

        <Stack.Screen name="Signup" options={getScreenOptions('Signup')}>
          {() => (
            <Suspense fallback={<LoadingFallback />}>
              <SignupScreenWithNavigation onSignupSuccess={onLoginSuccess} />
            </Suspense>
          )}
        </Stack.Screen>

        <Stack.Screen name="Terms" options={getScreenOptions('Terms')}>
          {() => (
            <Suspense fallback={<LoadingFallback />}>
              <TermsOfServiceScreenWithNavigation />
            </Suspense>
          )}
        </Stack.Screen>

        <Stack.Screen name="Privacy" options={getScreenOptions('Privacy')}>
          {() => (
            <Suspense fallback={<LoadingFallback />}>
              <PrivacyPolicyScreenWithNavigation />
            </Suspense>
          )}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  );
};

/**
 * Login screen wrapper with navigation
 */
interface LoginScreenWrapperProps {
  onLoginSuccess: () => void;
}

const LoginScreenWithNavigation: React.FC<LoginScreenWrapperProps> = ({
  onLoginSuccess,
}) => {
  const navigation = useNavigation<any>();

  return (
    <LoginScreen
      onTermsPress={() => navigation.navigate('Terms')}
      onPrivacyPress={() => navigation.navigate('Privacy')}
      onLoginSuccess={() => {
        navigation.navigate('Main');
        onLoginSuccess();
      }}
      onSignupPress={() => navigation.navigate('Signup')}
    />
  );
};

/**
 * Signup screen wrapper with navigation
 */
interface SignupScreenWrapperProps {
  onSignupSuccess: () => void;
}

const SignupScreenWithNavigation: React.FC<SignupScreenWrapperProps> = ({
  onSignupSuccess,
}) => {
  const navigation = useNavigation<any>();

  return (
    <SignupScreen
      onLoginPress={() => navigation.navigate('Login')}
      onTermsPress={() => navigation.navigate('Terms')}
      onPrivacyPress={() => navigation.navigate('Privacy')}
      onSignupSuccess={() => {
        navigation.navigate('Main');
        onSignupSuccess();
      }}
    />
  );
};

/**
 * Terms of Service screen wrapper with navigation
 */
const TermsOfServiceScreenWithNavigation: React.FC = () => {
  const navigation = useNavigation<any>();

  return <TermsOfServiceScreen onBack={() => navigation.goBack()} />;
};

/**
 * Privacy Policy screen wrapper with navigation
 */
const PrivacyPolicyScreenWithNavigation: React.FC = () => {
  const navigation = useNavigation<any>();

  return <PrivacyPolicyScreen onBack={() => navigation.goBack()} />;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  splash: {
    flex: 1,
    justifyContent: typography.align.center,
    alignItems: typography.align.center,
  },
  splashGate: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});

export default AppContent;
