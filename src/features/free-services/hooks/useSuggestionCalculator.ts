/**
 * Fetches one Suggestions & Remedies endpoint for the Kundli birth payload.
 * Reuses the shared Kundli response cache so reopening the screen does not
 * repeat the request for the same birth details + language.
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {
  getBasicGemSuggestion,
  getPujaSuggestion,
  getRudrakshaSuggestion,
} from '../../../services/api/astrologyApi/astrology.api';
import type {
  BasicGemSuggestionResponse,
  PujaSuggestionResponse,
  RudrakshaSuggestionResponse,
} from '../../../services/api/astrologyApi/astrology.types';
import {useAppStore} from '../../../stores/app.store';
import {
  buildKundliCacheKey,
  fetchWithCache,
  getCachedResponse,
  hasCachedResponse,
} from '../utils/kundliApiCache';
import {
  resolveSuggestionPayload,
  type SuggestionCalculatorKind,
} from '../utils/suggestionCalculator';

/** Single-endpoint remedy calculators handled by this hook. */
export type RemedyCalculatorKind = Extract<
  SuggestionCalculatorKind,
  'gem' | 'puja' | 'rudraksha'
>;

export type SuggestionCalculatorData =
  | BasicGemSuggestionResponse
  | PujaSuggestionResponse
  | RudrakshaSuggestionResponse;

export interface UseSuggestionCalculatorReturn {
  data: SuggestionCalculatorData | null;
  loading: boolean;
  error: any;
  missingDetails: boolean;
  reload: () => void;
}

const requestForKind = (
  kind: RemedyCalculatorKind,
  payload: NonNullable<ReturnType<typeof resolveSuggestionPayload>>,
): Promise<SuggestionCalculatorData> => {
  switch (kind) {
    case 'gem':
      return getBasicGemSuggestion(payload);
    case 'puja':
      return getPujaSuggestion(payload);
    case 'rudraksha':
      return getRudrakshaSuggestion(payload);
  }
};

export const useSuggestionCalculator = (
  kind: RemedyCalculatorKind,
  result: any,
): UseSuggestionCalculatorReturn => {
  const language = useAppStore(state => state.language);
  const payload = useMemo(() => resolveSuggestionPayload(result), [result]);
  const payloadRef = useRef(payload);

  const cacheKeyFor = useCallback(
    (value: NonNullable<typeof payload>) =>
      buildKundliCacheKey(`suggestion_${kind}:${language || 'en'}`, value),
    [kind, language],
  );

  const [data, setData] = useState<SuggestionCalculatorData | null>(() => {
    if (!payload || !hasCachedResponse(cacheKeyFor(payload))) {
      return null;
    }
    return getCachedResponse<SuggestionCalculatorData>(cacheKeyFor(payload));
  });
  const [loading, setLoading] = useState(() =>
    payload ? !hasCachedResponse(cacheKeyFor(payload)) : false,
  );
  const [error, setError] = useState<any>(null);

  const fetchData = useCallback(
    async (force = false) => {
      const target = payloadRef.current;
      if (!target) {
        setData(null);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      await fetchWithCache<SuggestionCalculatorData>({
        key: cacheKeyFor(target),
        request: () => requestForKind(kind, target),
        apply: settled => {
          if (payloadRef.current !== target) {
            return;
          }
          setData(settled.data ?? null);
          setError(settled.error);
        },
        bypassCache: force,
      });

      if (payloadRef.current === target) {
        setLoading(false);
      }
    },
    [cacheKeyFor, kind],
  );

  useEffect(() => {
    payloadRef.current = payload;

    if (!payload) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    if (hasCachedResponse(cacheKeyFor(payload))) {
      setData(
        getCachedResponse<SuggestionCalculatorData>(cacheKeyFor(payload)),
      );
      setError(null);
      setLoading(false);
      return;
    }

    fetchData();
  }, [payload, cacheKeyFor, fetchData]);

  return {
    data,
    loading,
    error,
    missingDetails: !payload,
    reload: () => fetchData(true),
  };
};
