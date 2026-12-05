import {Buffer} from 'buffer';
import axios from 'axios';

import type {
  AbhijeetMuhurtaResponse,
  AdvancedPanchangResponse,
  AscendantReportPayload,
  AstrologyMuhurtaPayload,
  AstroDetailsResponse,
  BasicPanchangResponse,
  BirthDetailsResponse,
  ChaughadiyaMuhurtaResponse,
  CurrentCharDashaResponse,
  CurrentYoginiDashaResponse,
  DailyNakshatraPredictionResponse,
  GeocodeResult,
  GeneralAscendantReportResponse,
  GeneralNakshatraReportResponse,
  HoraMuhurtaResponse,
  HoroscopeChartPayload,
  HoroscopeChartResponse,
  HoroscopeChartType,
  HoroscopeResponse,
  KalsarpaResponse,
  LalKitabDebtsResponse,
  LalKitabHousesResponse,
  LalKitabHoroscopeResponse,
  LalKitabPlanetsResponse,
  LalKitabRequestPayload,
  MajorCharDashaResponse,
  MajorDashaPeriod,
  MajorYoginiDashaResponse,
  ManglikResponse,
  MatchAstroDetails,
  MatchAshtakootPoints,
  MatchMakingPayload,
  MatchMakingReport,
  MatchManglikReport,
  MatchObstructions,
  NumeroPredictionResponse,
  NumeroRequestPayload,
  NumeroTableResponse,
  NumeroTitleDescriptionResponse,
  BirthPlace,
  PitraDoshaResponse,
  PlanetPosition,
  SadhesatiCurrentStatusResponse,
  SadhesatiLifeDetailsResponse,
  SadhesatiRemediesResponse,
  BasicGemSuggestionResponse,
  KpHouseSignificatorResponse,
  KpPlanetsResponse,
  KpRequestPayload,
  PujaSuggestionResponse,
  RudrakshaSuggestionResponse,
} from './astrology.types';
import {useAppStore} from '../../../stores/app.store';

const ASTROLOGY_API_BASE_URL = 'https://json.astrologyapi.com';
const ASTROLOGY_API_USERNAME = '618742';
const ASTROLOGY_API_PASSWORD = '7c20599eb23be276e8c8ace8bef880c2';

const getAuthorizationHeader = () => {
  const credentials = `${ASTROLOGY_API_USERNAME}:${ASTROLOGY_API_PASSWORD}`;
  const encodedCredentials = Buffer.from(credentials).toString('base64');

  return `Basic ${encodedCredentials}`;
};

/**
 * All numerlogy endpoints are always requested in English, mirroring the
 * match-making endpoints that also force `Accept-Language: en`.
 */
const NUMERO_HEADERS = {'Accept-Language': 'en'};

/** Numerology-specific wrapper that forces the English Accept-Language header. */
const requestNumero = <T>(
  endpoint: string,
  payload: NumeroRequestPayload,
): Promise<T> => requestAstrology<T>(endpoint, payload, NUMERO_HEADERS);

const buildFormBody = (payload: Record<string, unknown>) => {
  const params = new URLSearchParams();

  Object.entries(payload).forEach(([key, value]) => {
    params.append(key, String(value));
  });

  return params.toString();
};

const requestAstrology = async <T>(
  endpoint: string,
  payload: object,
  extraHeaders: Record<string, string> = {},
) => {
  try {
    const response = await astrologyApiClient.request<T>({
      method: 'POST',
      url: endpoint,
      data: buildFormBody(payload as Record<string, unknown>),
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        ...extraHeaders,
      },
    });

    return response.data;
  } catch (error: any) {
    const status = error?.response?.status;
    const data = error?.response?.data;
    const message =
      typeof data === 'string'
        ? data
        : data?.message ||
          data?.error ||
          error?.message ||
          'Astrology API request failed';

    throw new Error(
      `Astrology API request failed (${status || 'unknown'}): ${message}`,
    );
  }
};

const astrologyApiClient = axios.create({
  baseURL: ASTROLOGY_API_BASE_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    Authorization: getAuthorizationHeader(),
  },
});

astrologyApiClient.interceptors.request.use(config => {
  config.headers = {
    ...config.headers,
    Authorization: getAuthorizationHeader(),
  } as typeof config.headers;

  return config;
});

export const geocodeAddress = async (
  address: string,
): Promise<GeocodeResult> => {
  const encodedAddress = encodeURIComponent(address);
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodedAddress}`;

  const response = await axios.get(url, {
    headers: {
      'User-Agent': 'DhwaniAstro/1.0',
    },
  });

  const firstResult = Array.isArray(response.data) ? response.data[0] : null;

  if (!firstResult) {
    throw new Error('No coordinates found for the selected address.');
  }

  return {
    display_name: firstResult.display_name,
    lat: firstResult.lat,
    lon: firstResult.lon,
  };
};

// ============================================
// Birth place resolution (latitude / longitude / timezone)
//
// Nominatim resolves the coordinates but does not return a timezone, so the
// coordinates are looked up in a second, key-free reverse-timezone service.
// Neither call sends credentials.
// ============================================

type ZonedDateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

const getZonedDateParts = (
  ianaTimezone: string,
  date: Date,
): ZonedDateParts | null => {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: ianaTimezone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const partsFormatter = formatter as unknown as {
      formatToParts?: (input: Date) => Array<{type: string; value: string}>;
    };

    if (typeof partsFormatter.formatToParts === 'function') {
      const values: Record<string, string> = {};
      partsFormatter.formatToParts(date).forEach(part => {
        values[part.type] = part.value;
      });

      return {
        year: Number(values.year),
        month: Number(values.month),
        day: Number(values.day),
        // Intl can report hour 24 for midnight with hour12: false.
        hour: Number(values.hour) % 24,
        minute: Number(values.minute),
        second: Number(values.second),
      };
    }

    // Engines without formatToParts still produce a stable en-US string.
    const match = /(\d+)\/(\d+)\/(\d+),?\s+(\d+):(\d+):(\d+)/.exec(
      formatter.format(date),
    );

    if (!match) {
      return null;
    }

    return {
      month: Number(match[1]),
      day: Number(match[2]),
      year: Number(match[3]),
      hour: Number(match[4]) % 24,
      minute: Number(match[5]),
      second: Number(match[6]),
    };
  } catch {
    return null;
  }
};

/**
 * UTC offset in hours of an IANA zone at a given instant, e.g. 5.5 for
 * Asia/Kolkata. Returns null when the zone is unknown or Intl is missing.
 */
const getTimezoneOffsetHours = (
  ianaTimezone: string,
  at: Date,
): number | null => {
  const parts = getZonedDateParts(ianaTimezone, at);
  if (!parts) {
    return null;
  }

  // Reading the zone's wall clock as if it were UTC, then comparing it with the
  // real instant, yields the zone's own offset — independent of the device's.
  const wallClockAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );

  return Number(((wallClockAsUtc - at.getTime()) / 60000 / 60).toFixed(4));
};

interface TimezoneLookupResponse {
  timezone?: string;
  utc_offset_seconds?: number;
}

const lookupTimezoneForCoordinates = async (
  lat: number,
  lon: number,
  at: Date,
): Promise<{name: string | null; offsetHours: number}> => {
  const url =
    'https://api.open-meteo.com/v1/forecast?latitude=' +
    lat +
    '&longitude=' +
    lon +
    '&timezone=auto&current=temperature_2m';

  const response = await axios.get<TimezoneLookupResponse>(url, {
    timeout: 15000,
  });

  const name =
    typeof response.data?.timezone === 'string' ? response.data.timezone : null;

  if (name) {
    // Prefer the historical offset for the birth moment, not "now".
    const historical = getTimezoneOffsetHours(name, at);
    if (historical !== null) {
      return {name, offsetHours: historical};
    }
  }

  // Used only when Intl cannot report the zone, e.g. an older JS engine.
  const currentOffset = response.data?.utc_offset_seconds;
  if (typeof currentOffset === 'number' && Number.isFinite(currentOffset)) {
    return {name, offsetHours: Number((currentOffset / 3600).toFixed(4))};
  }

  throw new Error('No timezone found for the selected birth place.');
};

/**
 * Resolves a selected place-of-birth into the values the astrology APIs need:
 * latitude, longitude and the UTC offset in hours at `at` (the birth moment).
 *
 * Coordinates come from the same geocoder the rest of the Kundli flow uses.
 * The timezone is required: falling back to the device's own offset would
 * silently compute the chart for the wrong location, so a failed lookup is
 * reported to the user instead.
 */
export const resolveBirthPlace = async (
  address: string,
  at: Date = new Date(),
): Promise<BirthPlace> => {
  const coords = await geocodeAddress(address);
  const lat = Number(coords.lat);
  const lon = Number(coords.lon);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new Error('No coordinates found for the selected address.');
  }

  let lookup: {name: string | null; offsetHours: number};
  try {
    lookup = await lookupTimezoneForCoordinates(lat, lon, at);
  } catch {
    throw new Error(
      'Unable to resolve the timezone of the selected birth place. Please check your connection and try again.',
    );
  }

  if (!Number.isFinite(lookup.offsetHours)) {
    throw new Error(
      'Unable to resolve the timezone of the selected birth place. Please check your connection and try again.',
    );
  }

  return {
    place: coords.display_name,
    lat,
    lon,
    timezone: lookup.offsetHours,
    timezoneName: lookup.name,
  };
};

export const getChaughadiyaMuhurta = async (
  payload: AstrologyMuhurtaPayload,
): Promise<ChaughadiyaMuhurtaResponse> => {
  return requestAstrology<ChaughadiyaMuhurtaResponse>(
    '/v1/chaughadiya_muhurta',
    payload,
  );
};

export const getAbhijeetMuhurta = async (
  payload: AstrologyMuhurtaPayload,
): Promise<AbhijeetMuhurtaResponse> => {
  return requestAstrology<AbhijeetMuhurtaResponse>(
    '/v1/advanced_panchang',
    payload,
  );
};

export const getAdvancedPanchang = async (
  payload: AstrologyMuhurtaPayload,
): Promise<AdvancedPanchangResponse> => {
  return requestAstrology<AdvancedPanchangResponse>(
    '/v1/advanced_panchang',
    payload,
  );
};

export const getHoraMuhurta = async (
  payload: AstrologyMuhurtaPayload,
): Promise<HoraMuhurtaResponse> => {
  return requestAstrology<HoraMuhurtaResponse>('/v1/hora_muhurta', payload);
};

// ============================================
// Kundli (Birth Chart) endpoints
// https://json.astrologyapi.com/v1/birth_details
// https://json.astrologyapi.com/v1/basic_panchang
// https://json.astrologyapi.com/v1/astro_details
// https://json.astrologyapi.com/v1/planets
// https://json.astrologyapi.com/v1/major_vdasha
//
// All endpoints accept the same birth-details payload (day, month, year,
// hour, min, lat, lon, tzone) and are meant to be called in parallel.
// ============================================

export const getBirthDetails = async (
  payload: AstrologyMuhurtaPayload,
): Promise<BirthDetailsResponse> => {
  return requestAstrology<BirthDetailsResponse>('/v1/birth_details', payload);
};

export const getBasicPanchang = async (
  payload: AstrologyMuhurtaPayload,
): Promise<BasicPanchangResponse> => {
  return requestAstrology<BasicPanchangResponse>('/v1/basic_panchang', payload);
};

export const getAstroDetails = async (
  payload: AstrologyMuhurtaPayload,
): Promise<AstroDetailsResponse> => {
  return requestAstrology<AstroDetailsResponse>('/v1/astro_details', payload);
};

export const getPlanets = async (
  payload: AstrologyMuhurtaPayload,
): Promise<PlanetPosition[]> => {
  return requestAstrology<PlanetPosition[]>('/v1/planets', payload);
};

export const getMajorVdasha = async (
  payload: AstrologyMuhurtaPayload,
): Promise<MajorDashaPeriod[]> => {
  return requestAstrology<MajorDashaPeriod[]>('/v1/major_vdasha', payload);
};

// ============================================
// General Ascendant / Nakshatra Report endpoints
// https://json.astrologyapi.com/v1/general_ascendant_report
// https://json.astrologyapi.com/v1/general_nakshatra_report
//
// Both take the same birth-details payload (day, month, year, hour, min, lat,
// lon, tzone) and are independent of each other, so the caller requests them
// in parallel. The ascendant report returns the rising sign plus its
// description, the nakshatra report returns sectioned paragraphs.
// ============================================

/** The ascendant / nakshatra report text is always requested in English. */
const REPORT_HEADERS = {'Accept-Language': 'en'};

const requestReport = <T>(endpoint: string, payload: object): Promise<T> =>
  requestAstrology<T>(endpoint, payload, REPORT_HEADERS);

/** POST /v1/general_ascendant_report — the rising sign and its description. */
export const getGeneralAscendantReport = async (
  payload: AscendantReportPayload,
): Promise<GeneralAscendantReportResponse> => {
  return requestReport<GeneralAscendantReportResponse>(
    '/v1/general_ascendant_report',
    payload,
  );
};

/**
 * POST /v1/general_nakshatra_report — sectioned personality paragraphs.
 *
 * Takes the plain birth-details payload. The Kundli form also sends the gender
 * it collected (`GeneralNakshatraReportPayload`), which the API tolerates but
 * does not require, so both callers are accepted.
 */
export const getGeneralNakshatraReport = async (
  payload: AstrologyMuhurtaPayload,
): Promise<GeneralNakshatraReportResponse> => {
  return requestReport<GeneralNakshatraReportResponse>(
    '/v1/general_nakshatra_report',
    payload,
  );
};

// ============================================
// Horoscope (Sun Sign Prediction) endpoints
// https://json.astrologyapi.com/v1/sun_sign_prediction/daily/:zodiacName
//
// The `today` endpoint returns a flat prediction object, while the
// `previous` / `next` endpoints wrap the prediction (plus ratings)
// inside a nested `prediction` object. `HoroscopeResponse` models both.
// ============================================

const HOROSCOPE_TIMEZONE = 5.5;

export const getSunSignPredictionToday = async (
  zodiacName: string,
  timezone: number = HOROSCOPE_TIMEZONE,
): Promise<HoroscopeResponse> => {
  return requestAstrology<HoroscopeResponse>(
    `/v1/sun_sign_prediction/daily/${zodiacName}`,
    {timezone},
  );
};

export const getSunSignPredictionPrevious = async (
  zodiacName: string,
  timezone: number = HOROSCOPE_TIMEZONE,
): Promise<HoroscopeResponse> => {
  return requestAstrology<HoroscopeResponse>(
    `/v1/sun_sign_prediction/daily/previous/${zodiacName}`,
    {timezone},
  );
};

export const getSunSignPredictionNext = async (
  zodiacName: string,
  timezone: number = HOROSCOPE_TIMEZONE,
): Promise<HoroscopeResponse> => {
  return requestAstrology<HoroscopeResponse>(
    `/v1/sun_sign_prediction/daily/next/${zodiacName}`,
    {timezone},
  );
};

// ============================================
// Daily Nakshatra Prediction endpoints
// https://json.astrologyapi.com/v1/daily_nakshatra_prediction/previous
// https://json.astrologyapi.com/v1/daily_nakshatra_prediction
// https://json.astrologyapi.com/v1/daily_nakshatra_prediction/next
//
// All three take the same birth-details payload (day, month, year, hour, min,
// lat, lon, tzone) and return the same response shape. The endpoint alone
// decides which day the prediction is for, so the birth details are never
// replaced with the prediction date.
// ============================================

/** The Nakshatra predictions are always requested in English. */
const NAKSHATRA_HEADERS = {'Accept-Language': 'en'};

const requestNakshatra = <T>(
  endpoint: string,
  payload: AstrologyMuhurtaPayload,
): Promise<T> => requestAstrology<T>(endpoint, payload, NAKSHATRA_HEADERS);

/** POST /v1/daily_nakshatra_prediction/previous — yesterday's prediction. */
export const getPreviousNakshatraPrediction = async (
  payload: AstrologyMuhurtaPayload,
): Promise<DailyNakshatraPredictionResponse> => {
  return requestNakshatra<DailyNakshatraPredictionResponse>(
    '/v1/daily_nakshatra_prediction/previous',
    payload,
  );
};

/** POST /v1/daily_nakshatra_prediction — today's prediction. */
export const getDailyNakshatraPrediction = async (
  payload: AstrologyMuhurtaPayload,
): Promise<DailyNakshatraPredictionResponse> => {
  return requestNakshatra<DailyNakshatraPredictionResponse>(
    '/v1/daily_nakshatra_prediction',
    payload,
  );
};

/** POST /v1/daily_nakshatra_prediction/next — tomorrow's prediction. */
export const getNextNakshatraPrediction = async (
  payload: AstrologyMuhurtaPayload,
): Promise<DailyNakshatraPredictionResponse> => {
  return requestNakshatra<DailyNakshatraPredictionResponse>(
    '/v1/daily_nakshatra_prediction/next',
    payload,
  );
};

// ============================================
// Horoscope Chart (horo_chart_image) endpoints
// https://json.astrologyapi.com/v1/horo_chart_image/:chalit
// https://json.astrologyapi.com/v1/horo_chart_image/:D9
// Both endpoints accept the same request body and return an SVG string.
// ============================================

/**
 * Normalises the horo_chart_image response into a uniform `{svg}` shape.
 *
 * The `chalit` endpoint returns the raw SVG string, while the `D9` endpoint
 * wraps it in a JSON object (`{svg: "..."}`). Handle both so every caller
 * receives a consistent response.
 */
export const normalizeHoroscopeChartResponse = (
  data: unknown,
): HoroscopeChartResponse => {
  if (typeof data === 'string' && data.length > 0) {
    return {svg: data};
  }

  if (
    data &&
    typeof data === 'object' &&
    typeof (data as {svg?: unknown}).svg === 'string'
  ) {
    return {svg: (data as {svg: string}).svg};
  }

  return {};
};

export const getHoroscopeChart = async (
  chartType: HoroscopeChartType,
  payload: HoroscopeChartPayload,
): Promise<HoroscopeChartResponse> => {
  const endpoint = `/v1/horo_chart_image/${chartType}`;
  const startedAt = Date.now();

  console.log(`[BirthChart] ${chartType} API request`, {
    endpoint,
    ...payload,
  });

  try {
    const data = await requestAstrology<unknown>(
      endpoint,
      payload as unknown as Record<string, unknown>,
    );

    // The Chalit endpoint returns the raw SVG string while the D9 endpoint
    // wraps it in `{svg}`. Normalise both shapes here.
    const normalized = normalizeHoroscopeChartResponse(data);
    const svgLength = normalized.svg?.length || 0;

    console.log(`[BirthChart] ${chartType} API response`, {
      endpoint,
      rawType: typeof data,
      svgLength,
      validSvg: svgLength > 0,
      durationMs: Date.now() - startedAt,
    });

    return normalized;
  } catch (err: any) {
    console.log(`[BirthChart] ${chartType} API error`, {
      endpoint,
      message: err?.message,
      durationMs: Date.now() - startedAt,
    });
    throw err;
  }
};

// ============================================
// Kundli Dosha endpoints
// https://json.astrologyapi.com/v1/manglik
// https://json.astrologyapi.com/v1/kalsarpa_details
// https://json.astrologyapi.com/v1/pitra_dosha_report
// https://json.astrologyapi.com/v1/sadhesati_life_details
// https://json.astrologyapi.com/v1/sadhesati_current_status
// https://json.astrologyapi.com/v1/sadhesati_remedies
//
// All accept the same birth-details payload (day, month, year, hour, min,
// lat, lon, tzone).
// ============================================

/** AstrologyAPI language codes supported by the Sadhesati endpoints. */
const ASTROLOGY_LANGUAGE_CODES = new Set([
  'en',
  'hi',
  'ma',
  'bn',
  'ta',
  'te',
  'ml',
  'kn',
]);

/**
 * Maps the app / profile language code onto an AstrologyAPI Accept-Language
 * value. The app stores Marathi as ISO `mr`; the API expects `ma`.
 */
export const resolveAstrologyLanguage = (language?: string | null): string => {
  const normalized = (language || 'en').toLowerCase().trim();
  if (normalized === 'mr') {
    return 'ma';
  }
  if (ASTROLOGY_LANGUAGE_CODES.has(normalized)) {
    return normalized;
  }
  return 'en';
};

/** Accept-Language header driven by the app language store. */
const getSadhesatiHeaders = (): Record<string, string> => ({
  'Accept-Language': resolveAstrologyLanguage(useAppStore.getState().language),
});

/**
 * Accept-Language for Suggestions & Remedies endpoints (gem / puja /
 * rudraksha). Reuses the same language resolution as Sadhesati.
 */
const getSuggestionHeaders = (): Record<string, string> =>
  getSadhesatiHeaders();

export const getManglik = async (
  payload: AstrologyMuhurtaPayload,
): Promise<ManglikResponse> => {
  return requestAstrology<ManglikResponse>('/v1/manglik', payload);
};

export const getKalsarpaDetails = async (
  payload: AstrologyMuhurtaPayload,
): Promise<KalsarpaResponse> => {
  return requestAstrology<KalsarpaResponse>('/v1/kalsarpa_details', payload);
};

export const getPitraDoshaReport = async (
  payload: AstrologyMuhurtaPayload,
): Promise<PitraDoshaResponse> => {
  return requestAstrology<PitraDoshaResponse>(
    '/v1/pitra_dosha_report',
    payload,
  );
};

export const getSadhesatiLifeDetails = async (
  payload: AstrologyMuhurtaPayload,
): Promise<SadhesatiLifeDetailsResponse> => {
  return requestAstrology<SadhesatiLifeDetailsResponse>(
    '/v1/sadhesati_life_details',
    payload,
    getSadhesatiHeaders(),
  );
};

export const getSadhesatiCurrentStatus = async (
  payload: AstrologyMuhurtaPayload,
): Promise<SadhesatiCurrentStatusResponse> => {
  return requestAstrology<SadhesatiCurrentStatusResponse>(
    '/v1/sadhesati_current_status',
    payload,
    getSadhesatiHeaders(),
  );
};

export const getSadhesatiRemedies = async (
  payload: AstrologyMuhurtaPayload,
): Promise<SadhesatiRemediesResponse> => {
  return requestAstrology<SadhesatiRemediesResponse>(
    '/v1/sadhesati_remedies',
    payload,
    getSadhesatiHeaders(),
  );
};

// ============================================
// Match Making (Kundli Milan) endpoints
// https://json.astrologyapi.com/v1/match_making_report
// https://json.astrologyapi.com/v1/match_manglik_report
// https://json.astrologyapi.com/v1/match_astro_details
// https://json.astrologyapi.com/v1/match_obstructions
// https://json.astrologyapi.com/v1/match_ashtakoot_points
//
// All five accept the same two-person payload (MatchMakingPayload) and are
// independent of each other, so the caller runs them in parallel.
// ============================================

/** The Match Making report text is always requested in English. */
const MATCH_MAKING_HEADERS = {'Accept-Language': 'en'};

const requestMatchMaking = <T>(
  endpoint: string,
  payload: MatchMakingPayload,
): Promise<T> => requestAstrology<T>(endpoint, payload, MATCH_MAKING_HEADERS);

/** POST /v1/match_making_report — overview flags and the match conclusion. */
export const getMatchMakingReport = async (
  payload: MatchMakingPayload,
): Promise<MatchMakingReport> => {
  return requestMatchMaking<MatchMakingReport>(
    '/v1/match_making_report',
    payload,
  );
};

/** POST /v1/match_manglik_report — Manglik Dosha analysis of both parties. */
export const getMatchManglikReport = async (
  payload: MatchMakingPayload,
): Promise<MatchManglikReport> => {
  return requestMatchMaking<MatchManglikReport>(
    '/v1/match_manglik_report',
    payload,
  );
};

/** POST /v1/match_astro_details — astro details of both parties. */
export const getMatchAstroDetails = async (
  payload: MatchMakingPayload,
): Promise<MatchAstroDetails> => {
  return requestMatchMaking<MatchAstroDetails>(
    '/v1/match_astro_details',
    payload,
  );
};

/** POST /v1/match_obstructions — Vedha / other obstructions. */
export const getMatchObstructions = async (
  payload: MatchMakingPayload,
): Promise<MatchObstructions> => {
  return requestMatchMaking<MatchObstructions>(
    '/v1/match_obstructions',
    payload,
  );
};

/** POST /v1/match_ashtakoot_points — the 8 Koota score sheet. */
export const getMatchAshtakootPoints = async (
  payload: MatchMakingPayload,
): Promise<MatchAshtakootPoints> => {
  return requestMatchMaking<MatchAshtakootPoints>(
    '/v1/match_ashtakoot_points',
    payload,
  );
};

// ============================================
// Numerology endpoints
// https://json.astrologyapi.com/v1/numero_prediction/daily
// https://json.astrologyapi.com/v1/numero_table
// https://json.astrologyapi.com/v1/numero_report
// https://json.astrologyapi.com/v1/numero_fav_time
// https://json.astrologyapi.com/v1/numero_place_vastu
// https://json.astrologyapi.com/v1/numero_fasts_report
// https://json.astrologyapi.com/v1/numero_fav_lord
// https://json.astrologyapi.com/v1/numero_fav_mantra
//
// All accept the same {name, day, month, year} payload and are independent, so
// the caller fetches them in parallel.
// ============================================

/** POST /v1/numero_prediction/daily — today's prediction + lucky color/number. */
export const getNumeroPredictionDaily = async (
  payload: NumeroRequestPayload,
): Promise<NumeroPredictionResponse> => {
  return requestNumero<NumeroPredictionResponse>(
    '/v1/numero_prediction/daily',
    payload,
  );
};

/** POST /v1/numero_table — core numbers and favourite attributes. */
export const getNumeroTable = async (
  payload: NumeroRequestPayload,
): Promise<NumeroTableResponse> => {
  return requestNumero<NumeroTableResponse>('/v1/numero_table', payload);
};

/** POST /v1/numero_report — "What the Number Says About You". */
export const getNumeroReport = async (
  payload: NumeroRequestPayload,
): Promise<NumeroTitleDescriptionResponse> => {
  return requestNumero<NumeroTitleDescriptionResponse>(
    '/v1/numero_report',
    payload,
  );
};

/** POST /v1/numero_fav_time — favourable time for the number. */
export const getNumeroFavTime = async (
  payload: NumeroRequestPayload,
): Promise<NumeroTitleDescriptionResponse> => {
  return requestNumero<NumeroTitleDescriptionResponse>(
    '/v1/numero_fav_time',
    payload,
  );
};

/** POST /v1/numero_place_vastu — favourable place / vastu direction. */
export const getNumeroPlaceVastu = async (
  payload: NumeroRequestPayload,
): Promise<NumeroTitleDescriptionResponse> => {
  return requestNumero<NumeroTitleDescriptionResponse>(
    '/v1/numero_place_vastu',
    payload,
  );
};

/** POST /v1/numero_fasts_report — fast / vrata guidance. */
export const getNumeroFastsReport = async (
  payload: NumeroRequestPayload,
): Promise<NumeroTitleDescriptionResponse> => {
  return requestNumero<NumeroTitleDescriptionResponse>(
    '/v1/numero_fasts_report',
    payload,
  );
};

/** POST /v1/numero_fav_lord — favourable lord / deity to worship. */
export const getNumeroFavLord = async (
  payload: NumeroRequestPayload,
): Promise<NumeroTitleDescriptionResponse> => {
  return requestNumero<NumeroTitleDescriptionResponse>(
    '/v1/numero_fav_lord',
    payload,
  );
};

/** POST /v1/numero_fav_mantra — favourable Gayatri mantra. */
export const getNumeroFavMantra = async (
  payload: NumeroRequestPayload,
): Promise<NumeroTitleDescriptionResponse> => {
  return requestNumero<NumeroTitleDescriptionResponse>(
    '/v1/numero_fav_mantra',
    payload,
  );
};

// ============================================
// Lal Kitab endpoints
// https://json.astrologyapi.com/v1/lalkitab_horoscope
// https://json.astrologyapi.com/v1/lalkitab_debts
// https://json.astrologyapi.com/v1/lalkitab_houses
// https://json.astrologyapi.com/v1/lalkitab_planets
//
// All four accept the same birth-details payload (day, month, year, hour, min,
// lat, lon, tzone) and are independent of each other, so the caller fetches
// them in parallel.
// ============================================

/** The Lal Kitab report text is always requested in English. */
const LAL_KITAB_HEADERS = {'Accept-Language': 'en'};

const DASHA_HEADERS = {'Accept-Language': 'en'};

const requestLalKitab = <T>(
  endpoint: string,
  payload: LalKitabRequestPayload,
): Promise<T> => requestAstrology<T>(endpoint, payload, LAL_KITAB_HEADERS);

/** POST /v1/lalkitab_horoscope — planets placed in each of the 12 signs. */
export const getLalKitabHoroscope = async (
  payload: LalKitabRequestPayload,
): Promise<LalKitabHoroscopeResponse> => {
  return requestLalKitab<LalKitabHoroscopeResponse>(
    '/v1/lalkitab_horoscope',
    payload,
  );
};

/** POST /v1/lalkitab_debts — Lal Kitab debts with indications and events. */
export const getLalKitabDebts = async (
  payload: LalKitabRequestPayload,
): Promise<LalKitabDebtsResponse> => {
  return requestLalKitab<LalKitabDebtsResponse>('/v1/lalkitab_debts', payload);
};

/** POST /v1/lalkitab_houses — owner and planets for each of the 12 houses. */
export const getLalKitabHouses = async (
  payload: LalKitabRequestPayload,
): Promise<LalKitabHousesResponse> => {
  return requestLalKitab<LalKitabHousesResponse>(
    '/v1/lalkitab_houses',
    payload,
  );
};

/** POST /v1/lalkitab_planets — rashi, nature and position of every body. */
export const getLalKitabPlanets = async (
  payload: LalKitabRequestPayload,
): Promise<LalKitabPlanetsResponse> => {
  return requestLalKitab<LalKitabPlanetsResponse>(
    '/v1/lalkitab_planets',
    payload,
  );
};

/** POST /v1/major_chardasha — every major Char Dasha period sequentially. */
export const getMajorCharDasha = async (
  payload: AstrologyMuhurtaPayload,
): Promise<MajorCharDashaResponse> => {
  return requestAstrology<MajorCharDashaResponse>(
    '/v1/major_chardasha',
    payload,
    DASHA_HEADERS,
  );
};

/** POST /v1/current_chardasha — running Char Dasha breakdown. */
export const getCurrentCharDasha = async (
  payload: AstrologyMuhurtaPayload,
): Promise<CurrentCharDashaResponse> => {
  return requestAstrology<CurrentCharDashaResponse>(
    '/v1/current_chardasha',
    payload,
    DASHA_HEADERS,
  );
};

/** POST /v1/major_yogini_dasha — every major Yogini Dasha period sequentially. */
export const getMajorYoginiDasha = async (
  payload: AstrologyMuhurtaPayload,
): Promise<MajorYoginiDashaResponse> => {
  return requestAstrology<MajorYoginiDashaResponse>(
    '/v1/major_yogini_dasha',
    payload,
    DASHA_HEADERS,
  );
};

/** POST /v1/current_yogini_dasha — running Yogini Dasha breakdown. */
export const getCurrentYoginiDasha = async (
  payload: AstrologyMuhurtaPayload,
): Promise<CurrentYoginiDashaResponse> => {
  return requestAstrology<CurrentYoginiDashaResponse>(
    '/v1/current_yogini_dasha',
    payload,
    DASHA_HEADERS,
  );
};

// ============================================
// Suggestions and Remedies endpoints
// https://json.astrologyapi.com/v1/basic_gem_suggestion
// https://json.astrologyapi.com/v1/puja_suggestion
// https://json.astrologyapi.com/v1/rudraksha_suggestion
// ============================================

/** POST /v1/basic_gem_suggestion — LIFE / BENEFIC / LUCKY gemstones. */
export const getBasicGemSuggestion = async (
  payload: AstrologyMuhurtaPayload,
): Promise<BasicGemSuggestionResponse> => {
  return requestAstrology<BasicGemSuggestionResponse>(
    '/v1/basic_gem_suggestion',
    payload,
    getSuggestionHeaders(),
  );
};

/** POST /v1/puja_suggestion — summary + ranked puja recommendations. */
export const getPujaSuggestion = async (
  payload: AstrologyMuhurtaPayload,
): Promise<PujaSuggestionResponse> => {
  return requestAstrology<PujaSuggestionResponse>(
    '/v1/puja_suggestion',
    payload,
    getSuggestionHeaders(),
  );
};

/** POST /v1/rudraksha_suggestion — recommended rudraksha combination. */
export const getRudrakshaSuggestion = async (
  payload: AstrologyMuhurtaPayload,
): Promise<RudrakshaSuggestionResponse> => {
  return requestAstrology<RudrakshaSuggestionResponse>(
    '/v1/rudraksha_suggestion',
    payload,
    getSuggestionHeaders(),
  );
};

// ============================================
// KP (Krishnamurti Paddhati) endpoints
// https://json.astrologyapi.com/v1/kp_planets
// https://json.astrologyapi.com/v1/kp_house_significator
// ============================================

const requestKp = <T>(
  endpoint: string,
  payload: KpRequestPayload,
): Promise<T> => requestAstrology<T>(endpoint, payload, getSuggestionHeaders());

/** POST /v1/kp_planets — KP planet positions and lords. */
export const getKpPlanets = async (
  payload: KpRequestPayload,
): Promise<KpPlanetsResponse> => {
  return requestKp<KpPlanetsResponse>('/v1/kp_planets', payload);
};

/** POST /v1/kp_house_significator — planets signifying each house. */
export const getKpHouseSignificators = async (
  payload: KpRequestPayload,
): Promise<KpHouseSignificatorResponse> => {
  return requestKp<KpHouseSignificatorResponse>(
    '/v1/kp_house_significator',
    payload,
  );
};
