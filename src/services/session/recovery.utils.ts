type RecoveryScope =
  | 'SESSION_RECOVERY'
  | 'CHAT_RECOVERY'
  | 'CALL_RECOVERY'
  | 'TIMER_RECOVERY';

/** Server and device clocks rarely agree to the second; ignore small drift. */
export const TIMER_SYNC_TOLERANCE_MS = 2000;

/** Only pass identifiers and connection states here, never credentials. */
export const logRecovery = (
  scope: RecoveryScope,
  stage: string,
  details: Record<string, unknown> = {},
) => {
  console.log(`[${scope}] ${stage}`, details);
};

export const getRemainingSeconds = (endsAt: number): number =>
  Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));

export const withTimeout = <T, F>(
  promise: Promise<T>,
  ms: number,
  fallback: F,
): Promise<T | F> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      value => {
        clearTimeout(timer);
        resolve(value);
      },
      error => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
