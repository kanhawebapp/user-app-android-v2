/**
 * Fetches KP planets + house significators in parallel for the shared birth
 * payload. Reuses the Kundli response cache; partial failure is per-section.
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {
  getKpHouseSignificators,
  getKpPlanets,
} from '../../../services/api/astrologyApi/astrology.api';
import type {
  AstrologyMuhurtaPayload,
  KpHouseSignificatorResponse,
  KpPlanetsResponse,
} from '../../../services/api/astrologyApi/astrology.types';
import {
  buildKundliCacheKey,
  getCachedResponse,
  hasCachedResponse,
  setCachedResponse,
} from '../utils/kundliApiCache';
import {
  KP_ENDPOINTS,
  KP_SECTION_KEYS,
  isKpHousesEmpty,
  isKpPlanetsEmpty,
  normalizeKpHouses,
  normalizeKpPlanets,
  resolveKpInput,
  type KpHouseView,
  type KpPlanetView,
  type KpSection,
} from '../utils/kpCalculator';

export interface KpCalculatorData {
  planets: KpPlanetView[] | null;
  houses: KpHouseView[] | null;
}

export type KpCalculatorErrors = Record<KpSection, Error | null>;

export interface UseKpCalculatorReturn {
  data: KpCalculatorData;
  loading: boolean;
  errors: KpCalculatorErrors;
  error: Error | null;
  missingDetails: boolean;
  reload: () => void;
  isAllEmpty: boolean;
}

type KpRaw = Record<KpSection, unknown>;

const emptyData = (): KpRaw => ({
  planets: null,
  houses: null,
});

const emptyErrors = (): KpCalculatorErrors => ({
  planets: null,
  houses: null,
});

const FETCHERS: Record<
  KpSection,
  (payload: AstrologyMuhurtaPayload) => Promise<unknown>
> = {
  planets: getKpPlanets,
  houses: getKpHouseSignificators,
};

const cacheKeyFor = (
  section: KpSection,
  payload: AstrologyMuhurtaPayload,
): string => buildKundliCacheKey(KP_ENDPOINTS[section], payload);

const toError = (value: unknown, fallback: string): Error =>
  value instanceof Error ? value : new Error(fallback);

interface SettledResult {
  section: KpSection;
  data: unknown;
  error: Error | null;
}

export const useKpCalculator = (result: any): UseKpCalculatorReturn => {
  const payload = useMemo(() => resolveKpInput(result), [result]);
  const payloadRef = useRef(payload);
  const inFlightRef = useRef<Set<string>>(new Set());

  const [data, setData] = useState<KpRaw>(emptyData);
  const [errors, setErrors] = useState<KpCalculatorErrors>(emptyErrors);
  const [loading, setLoading] = useState(false);

  const payloadKey = useMemo(
    () => (payload ? JSON.stringify(payload) : ''),
    [payload],
  );

  const loadSection = useCallback(
    async (
      section: KpSection,
      target: AstrologyMuhurtaPayload,
      force: boolean,
    ): Promise<SettledResult> => {
      const key = cacheKeyFor(section, target);

      if (!force && hasCachedResponse(key)) {
        return {section, data: getCachedResponse(key), error: null};
      }

      if (inFlightRef.current.has(key)) {
        return {section, data: null, error: null};
      }

      inFlightRef.current.add(key);

      try {
        const response = await FETCHERS[section](target);
        setCachedResponse(key, response);
        return {section, data: response, error: null};
      } catch (e) {
        return {
          section,
          data: null,
          error: toError(e, 'Unable to load KP details. Please try again.'),
        };
      } finally {
        inFlightRef.current.delete(key);
      }
    },
    [],
  );

  const fetchAll = useCallback(
    async (target: AstrologyMuhurtaPayload, force: boolean) => {
      const targetKey = JSON.stringify(target);
      const cached = emptyData();
      let hasCached = false;

      KP_SECTION_KEYS.forEach(section => {
        const key = cacheKeyFor(section, target);
        if (!force && hasCachedResponse(key)) {
          cached[section] = getCachedResponse(key);
          hasCached = true;
        }
      });

      if (hasCached) {
        setData(cached);
        setErrors(emptyErrors());
        setLoading(false);
      } else {
        setData(emptyData());
        setErrors(emptyErrors());
        setLoading(true);
      }

      const settled = await Promise.all(
        KP_SECTION_KEYS.map(section => loadSection(section, target, force)),
      );

      if (JSON.stringify(payloadRef.current) !== targetKey) {
        return;
      }

      const next = emptyData();
      const nextErrors = emptyErrors();

      settled.forEach(({section, data: sectionData, error}) => {
        if (sectionData !== null && sectionData !== undefined) {
          next[section] = sectionData;
        }
        nextErrors[section] = error;
      });

      setData(next);
      setErrors(nextErrors);
      setLoading(false);
    },
    [loadSection],
  );

  useEffect(() => {
    payloadRef.current = payload;

    if (!payload) {
      setData(emptyData());
      setErrors(emptyErrors());
      setLoading(false);
      return;
    }

    fetchAll(payload, false);
  }, [payload, payloadKey, fetchAll]);

  const reload = useCallback(() => {
    const target = payloadRef.current;
    if (target) {
      fetchAll(target, true);
    }
  }, [fetchAll]);

  const normalized = useMemo<KpCalculatorData>(
    () => ({
      planets:
        data.planets === null
          ? null
          : normalizeKpPlanets(data.planets as KpPlanetsResponse),
      houses:
        data.houses === null
          ? null
          : normalizeKpHouses(data.houses as KpHouseSignificatorResponse),
    }),
    [data],
  );

  const error = useMemo(
    () =>
      KP_SECTION_KEYS.map(section => errors[section]).find(
        (e): e is Error => e !== null,
      ) ?? null,
    [errors],
  );

  const isAllEmpty = useMemo(() => {
    const planetsEmpty =
      normalized.planets === null || isKpPlanetsEmpty(normalized.planets);
    const housesEmpty =
      normalized.houses === null || isKpHousesEmpty(normalized.houses);
    return planetsEmpty && housesEmpty;
  }, [normalized]);

  return {
    data: normalized,
    loading,
    errors,
    error,
    missingDetails: !payload,
    reload,
    isAllEmpty,
  };
};
