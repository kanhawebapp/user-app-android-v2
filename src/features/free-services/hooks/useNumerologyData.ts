/**
 * Numerology data hook.
 *
 * Fetches all eight numerlogy endpoints in parallel with `Promise.all`:
 *  - /v1/numero_prediction/daily
 *  - /v1/numero_table
 *  - /v1/numero_report
 *  - /v1/numero_fav_time
 *  - /v1/numero_place_vastu
 *  - /v1/numero_fasts_report
 *  - /v1/numero_fav_lord
 *  - /v1/numero_fav_mantra
 *
 * `fetchWithCache` settles every request itself (it never rejects), so a single
 * failing endpoint does not prevent the other seven cards from rendering. Each
 * result lives in its own {@link AsyncResult} so the UI can show a per-card
 * loading / error / missing-data state. Successful responses are cached keyed by
 * endpoint + payload (+ language for the localised endpoints), so revisiting the
 * screen never repeats a request and `retry` only re-requests failed endpoints.
 */

import {useCallback, useEffect, useRef, useState} from 'react';

import {
  getNumeroFastsReport,
  getNumeroFavLord,
  getNumeroFavMantra,
  getNumeroFavTime,
  getNumeroPlaceVastu,
  getNumeroPredictionDaily,
  getNumeroReport,
  getNumeroTable,
  resolveAstrologyLanguage,
} from '../../../services/api/astrologyApi/astrology.api';
import type {
  NumeroPredictionResponse,
  NumeroRequestPayload,
  NumeroTableResponse,
  NumeroTitleDescriptionResponse,
} from '../../../services/api/astrologyApi/astrology.types';
import {useAppStore} from '../../../stores/app.store';
import {
  buildKundliCacheKey,
  fetchWithCache,
  getCachedResponse,
  hasCachedResponse,
} from '../utils/kundliApiCache';
import type {AsyncResult} from './asyncTypes';

export interface UseNumerologyDataReturn {
  prediction: AsyncResult<NumeroPredictionResponse>;
  table: AsyncResult<NumeroTableResponse>;
  report: AsyncResult<NumeroTitleDescriptionResponse>;
  favTime: AsyncResult<NumeroTitleDescriptionResponse>;
  placeVastu: AsyncResult<NumeroTitleDescriptionResponse>;
  fastsReport: AsyncResult<NumeroTitleDescriptionResponse>;
  favLord: AsyncResult<NumeroTitleDescriptionResponse>;
  favMantra: AsyncResult<NumeroTitleDescriptionResponse>;
  /** True while the parallel requests are in flight. */
  loading: boolean;
  /** Global error (e.g. missing birth details). Per-card errors live on the results. */
  error: any;
  /** Re-fetch all eight endpoints, bypassing the cache. */
  reload: () => void;
  /** Re-request only the endpoints that have not succeeded yet. */
  retry: () => void;
}

const empty = <T>(): AsyncResult<T> => ({
  data: null,
  error: null,
  loading: true,
});

const DAILY_ENDPOINT = 'numero_prediction/daily';

const ENDPOINTS = [
  DAILY_ENDPOINT,
  'numero_table',
  'numero_report',
  'numero_fav_time',
  'numero_place_vastu',
  'numero_fasts_report',
  'numero_fav_lord',
  'numero_fav_mantra',
] as const;

type NumeroEndpoint = (typeof ENDPOINTS)[number];

/**
 * Cache key for an endpoint. The daily prediction is always English, every
 * other endpoint is requested in the app language, so the language is part of
 * their key and a language switch never serves a stale translation.
 */
const cacheKeyFor = (
  endpoint: NumeroEndpoint,
  payload: NumeroRequestPayload,
): string =>
  endpoint === DAILY_ENDPOINT
    ? buildKundliCacheKey(endpoint, payload)
    : buildKundliCacheKey(endpoint, {
        ...payload,
        lang: resolveAstrologyLanguage(useAppStore.getState().language),
      });

/** Hydrates hook state synchronously from the response cache (if present). */
const hydrateSettled = <T>(
  endpoint: NumeroEndpoint,
  payload: NumeroRequestPayload | null,
): AsyncResult<T> => {
  const cached = payload
    ? getCachedResponse<T>(cacheKeyFor(endpoint, payload))
    : null;
  return cached ? {data: cached, error: null, loading: false} : empty();
};

export const useNumerologyData = (
  payload: NumeroRequestPayload | null,
): UseNumerologyDataReturn => {
  const [prediction, setPrediction] = useState<
    AsyncResult<NumeroPredictionResponse>
  >(() => hydrateSettled<NumeroPredictionResponse>(DAILY_ENDPOINT, payload));
  const [table, setTable] = useState<AsyncResult<NumeroTableResponse>>(() =>
    hydrateSettled<NumeroTableResponse>('numero_table', payload),
  );
  const [report, setReport] = useState<
    AsyncResult<NumeroTitleDescriptionResponse>
  >(() =>
    hydrateSettled<NumeroTitleDescriptionResponse>('numero_report', payload),
  );
  const [favTime, setFavTime] = useState<
    AsyncResult<NumeroTitleDescriptionResponse>
  >(() =>
    hydrateSettled<NumeroTitleDescriptionResponse>('numero_fav_time', payload),
  );
  const [placeVastu, setPlaceVastu] = useState<
    AsyncResult<NumeroTitleDescriptionResponse>
  >(() =>
    hydrateSettled<NumeroTitleDescriptionResponse>(
      'numero_place_vastu',
      payload,
    ),
  );
  const [fastsReport, setFastsReport] = useState<
    AsyncResult<NumeroTitleDescriptionResponse>
  >(() =>
    hydrateSettled<NumeroTitleDescriptionResponse>(
      'numero_fasts_report',
      payload,
    ),
  );
  const [favLord, setFavLord] = useState<
    AsyncResult<NumeroTitleDescriptionResponse>
  >(() =>
    hydrateSettled<NumeroTitleDescriptionResponse>('numero_fav_lord', payload),
  );
  const [favMantra, setFavMantra] = useState<
    AsyncResult<NumeroTitleDescriptionResponse>
  >(() =>
    hydrateSettled<NumeroTitleDescriptionResponse>(
      'numero_fav_mantra',
      payload,
    ),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<any>(null);

  // A fetch round in progress; further calls are ignored until it settles so a
  // re-render or a double-tapped Retry cannot fire duplicate requests.
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchData = useCallback(
    async (force = false) => {
      if (!payload) {
        setPrediction(empty());
        setTable(empty());
        setReport(empty());
        setFavTime(empty());
        setPlaceVastu(empty());
        setFastsReport(empty());
        setFavLord(empty());
        setFavMantra(empty());
        setLoading(false);
        setError(new Error('Birth details are missing.'));
        return;
      }

      if (inFlightRef.current) {
        return;
      }
      inFlightRef.current = true;

      const guard =
        <T>(apply: (result: AsyncResult<T>) => void) =>
        (result: AsyncResult<T>) => {
          if (mountedRef.current) {
            apply(result);
          }
        };

      const jobs: {
        endpoint: NumeroEndpoint;
        request: () => Promise<unknown>;
        apply: (result: AsyncResult<any>) => void;
      }[] = [
        {
          endpoint: DAILY_ENDPOINT,
          request: () => getNumeroPredictionDaily(payload),
          apply: setPrediction,
        },
        {
          endpoint: 'numero_table',
          request: () => getNumeroTable(payload),
          apply: setTable,
        },
        {
          endpoint: 'numero_report',
          request: () => getNumeroReport(payload),
          apply: setReport,
        },
        {
          endpoint: 'numero_fav_time',
          request: () => getNumeroFavTime(payload),
          apply: setFavTime,
        },
        {
          endpoint: 'numero_place_vastu',
          request: () => getNumeroPlaceVastu(payload),
          apply: setPlaceVastu,
        },
        {
          endpoint: 'numero_fasts_report',
          request: () => getNumeroFastsReport(payload),
          apply: setFastsReport,
        },
        {
          endpoint: 'numero_fav_lord',
          request: () => getNumeroFavLord(payload),
          apply: setFavLord,
        },
        {
          endpoint: 'numero_fav_mantra',
          request: () => getNumeroFavMantra(payload),
          apply: setFavMantra,
        },
      ];

      setLoading(true);
      setError(null);

      // Endpoints about to hit the network show their own loading state
      // (e.g. a failed card switches from its error to a skeleton on retry).
      if (!force) {
        jobs.forEach(job => {
          if (!hasCachedResponse(cacheKeyFor(job.endpoint, payload))) {
            job.apply(empty());
          }
        });
      }

      try {
        await Promise.all(
          jobs.map(job =>
            fetchWithCache({
              key: cacheKeyFor(job.endpoint, payload),
              request: job.request,
              apply: guard(job.apply),
              bypassCache: force,
            }),
          ),
        );
      } finally {
        inFlightRef.current = false;
        if (mountedRef.current) {
          setLoading(false);
        }
      }
    },
    [payload],
  );

  useEffect(() => {
    if (!payload) {
      fetchData();
      return;
    }

    // Every endpoint already cached: hydrate once in the state initialisers and
    // skip the request entirely (no duplicate API call when revisiting).
    const allCached = ENDPOINTS.every(endpoint =>
      hasCachedResponse(cacheKeyFor(endpoint, payload)),
    );
    if (!allCached) {
      fetchData();
    }
  }, [fetchData, payload]);

  const reload = useCallback(() => fetchData(true), [fetchData]);
  const retry = useCallback(() => fetchData(false), [fetchData]);

  return {
    prediction,
    table,
    report,
    favTime,
    placeVastu,
    fastsReport,
    favLord,
    favMantra,
    loading,
    error,
    reload,
    retry,
  };
};
