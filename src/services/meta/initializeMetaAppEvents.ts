import {Settings} from 'react-native-fbsdk-next';

/**
 * Initializes Meta (Facebook) App Events once for install / activation attribution.
 * Does not implement Facebook Login.
 *
 * Native App ID + Client Token must be set in:
 * - android/app/src/main/res/values/strings.xml
 * - ios/DhwaniAstro/Info.plist
 */
let didInitialize = false;

function logMetaInitFailure(error: unknown): void {
  if (__DEV__) {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'Unknown error';
    // Never log App ID, Client Token, or other credentials.
    console.warn(
      '[MetaAppEvents] Initialization failed; continuing without Meta App Events.',
      message,
    );
  }
}

/** Attach a non-sensitive catch if a Settings call ever returns a thenable. */
function ignoreRejectedPromise(value: unknown): void {
  if (
    value != null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as {then?: unknown}).then === 'function'
  ) {
    Promise.resolve(value).catch(logMetaInitFailure);
  }
}

export function initializeMetaAppEvents(): void {
  if (didInitialize) {
    return;
  }
  didInitialize = true;

  try {
    // Required on iOS (auto-init removed). Safe/idempotent on Android.
    // Current fbsdk-next Settings APIs are sync; ignoreRejectedPromise is defensive.
    ignoreRejectedPromise(Settings.initializeSDK() as unknown);

    // Ensure automatic install/activate logging and advertiser ID collection
    // for Meta Ads attribution. Native manifest/plist flags should match.
    ignoreRejectedPromise(Settings.setAutoLogAppEventsEnabled(true) as unknown);
    ignoreRejectedPromise(
      Settings.setAdvertiserIDCollectionEnabled(true) as unknown,
    );
  } catch (error) {
    logMetaInitFailure(error);
  }
}
