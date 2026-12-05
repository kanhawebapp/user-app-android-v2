export type AstrologyServiceType = 'chaughadiya' | 'abhijeet';

export type TimeValue =
  | string
  | {hour: number; minute: number; second?: number; min?: number; sec?: number};

export interface AstrologyMuhurtaPayload {
  day: number;
  month: number;
  year: number;
  hour: number;
  min: number;
  lat: number;
  lon: number;
  tzone: number;
}

/** Request body for the general nakshatra report endpoint (adds gender). */
export interface GeneralNakshatraReportPayload extends AstrologyMuhurtaPayload {
  gender: 'male' | 'female';
}

/**
 * Response for POST /v1/general_nakshatra_report.
 *
 * Each key is a report section holding one or more paragraphs. Any section
 * may be missing from the response.
 */
export interface GeneralNakshatraReportResponse {
  physical?: string | string[];
  character?: string | string[];
  education?: string | string[];
  family?: string | string[];
  health?: string | string[];
}

/**
 * Request body for the general ascendant report endpoint. The API only needs
 * the birth details, so it reuses the shared Kundli payload unchanged.
 */
export type AscendantReportPayload = AstrologyMuhurtaPayload;

/** The `asc_report` block of the general ascendant report response. */
export interface AscendantReportBlock {
  /** The rising sign, e.g. 'Virgo'. */
  ascendant?: string | null;
  /** The long-form ascendant description. */
  report?: string | null;
}

/**
 * Response for POST /v1/general_ascendant_report.
 *
 * The API nests both values under `asc_report`. The same two fields are also
 * accepted at the top level so a change of the wrapper shape cannot break the
 * report.
 */
export interface GeneralAscendantReportResponse extends AscendantReportBlock {
  asc_report?: AscendantReportBlock | null;
}

export interface ChaughadiyaMuhurtaResponse {
  chaughadiya?: {
    day?: {
      time?: string;
      muhurta_name?: string;
    } | null;
    night?: {
      time?: string;
      muhurta_name?: string;
    } | null;
  } | null;
}

export interface AbhijeetMuhurtaResponse {
  abhijit_muhurta?: {
    start?: string;
    end?: string;
  } | null;
}

export interface AdvancedPanchangResponse {
  day?: string;
  sunrise?: TimeValue;
  sunset?: TimeValue;
  moonrise?: TimeValue;
  moonset?: TimeValue;
  tithi?: {
    details?: {
      tithi_number?: string;
      tithi_name?: string;
      special?: string;
      deity?: string;
      summary?: string;
    };
    end_time?: TimeValue;
  };
  nakshatra?: {
    details?: {
      nak_number?: string;
      nak_name?: string;
      ruler?: string;
      deity?: string;
      special?: string;
      summary?: string;
    };
    end_time?: TimeValue;
  };
  yog?: {
    details?: {
      yog_number?: string;
      yog_name?: string;
      special?: string;
      meaning?: string;
    };
    end_time?: TimeValue;
  };
  karan?: {
    details?: {
      karan_number?: string;
      karan_name?: string;
      deity?: string;
      special?: string;
    };
    end_time?: TimeValue;
  };
  rahukaal?: {
    start?: TimeValue;
    end?: TimeValue;
  };
  yamghant_kaal?: {
    start?: TimeValue;
    end?: TimeValue;
  };
  guliKaal?: {
    start?: TimeValue;
    end?: TimeValue;
  };
  abhijit_muhurta?: {
    start?: TimeValue;
    end?: TimeValue;
  };
  paksha?: string;
  ritu?: string;
  sun_sign?: string;
  moon_sign?: string;
  ayana?: string;
  vikram_samvat?: string;
  vkram_samvat_name?: string;
  shaka_samvat?: string;
  shaka_samvat_name?: string;
  disha_shool?: string;
  disha_shool_remedies?: string;
}

export interface HoraMuhurtaResponse {
  hora?: {
    day?: Array<{
      time?: string;
      hora?: string;
    }> | null;
    night?: Array<{
      time?: string;
      hora?: string;
    }> | null;
  } | null;
}

export interface GeocodeResult {
  display_name: string;
  lat: string;
  lon: string;
}

// ============================================
// Horoscope (Sun Sign Prediction) types
// Mapped for the astrologyapi.com
// sun_sign_prediction/daily/:zodiacName endpoints.
// ============================================

/** Tab selector for daily horoscope predictions. */
export type HoroscopeTab = 'today' | 'previous' | 'next';

/** A single zodiac prediction section (personal life, profession, ...). */
export interface HoroscopePrediction {
  personal_life?: string;
  profession?: string;
  health?: string;
  emotions?: string;
  travel?: string;
  luck?: string;

  // Ratings are only returned by the previous/next endpoints.
  personal_life_rating?: number;
  profession_rating?: number;
  health_rating?: number;
  emotions_rating?: number;
  travel_rating?: number;
  luck_rating?: number;
}

/**
 * Raw response for the sun sign prediction endpoints.
 *
 * - `today` returns a **flat** object (just the 6 prediction texts).
 * - `previous` / `next` return a **nested** object with `status`,
 *   `sun_sign`, `prediction_date` and a `prediction` block that also
 *   contains the ratings.
 *
 * The util `getHoroscopeViewModel` normalises both shapes into one view model.
 */
export interface HoroscopeResponse {
  status?: boolean;
  sun_sign?: string;
  prediction_date?: string;
  prediction?: HoroscopePrediction;

  // Flat fields returned by the "today" endpoint
  personal_life?: string;
  profession?: string;
  health?: string;
  emotions?: string;
  travel?: string;
  luck?: string;
}

// ============================================
// Daily Nakshatra Prediction types
// Mapped for the astrologyapi.com /v1/daily_nakshatra_prediction,
// /v1/daily_nakshatra_prediction/previous and
// /v1/daily_nakshatra_prediction/next endpoints.
//
// All three take the same birth-details request body (day, month, year, hour,
// min, lat, lon, tzone) and return the same shape; only the day the
// prediction is for differs, which the endpoint decides.
// ============================================

/** Tab selector for the daily Nakshatra prediction endpoints. */
export type NakshatraPredictionTab = 'yesterday' | 'today' | 'tomorrow';

/** The six prediction paragraphs returned for the selected day. */
export interface DailyNakshatraPrediction {
  health?: string | null;
  emotions?: string | null;
  profession?: string | null;
  luck?: string | null;
  personal_life?: string | null;
  travel?: string | null;
}

/** Response shared by the three daily Nakshatra prediction endpoints. */
export interface DailyNakshatraPredictionResponse {
  birth_moon_sign?: string | null;
  birth_moon_nakshatra?: string | null;
  prediction?: DailyNakshatraPrediction | null;
  prediction_date?: string | null;
}

// ============================================
// Horoscope Chart (horo_chart_image) types
// Mapped for the astrologyapi.com
// /v1/horo_chart_image/:chalit and /v1/horo_chart_image/:D9 endpoints.
// ============================================

/**
 * Charts rendered on the Basic and Planets tabs (fetched together and
 * cached after the first successful request).
 */
export type BaseChartType = 'chalit' | 'D9';

/**
 * All chart variants supported by the horo_chart_image endpoint, including
 * every divisional (Varga) chart rendered on the Divisional Charts tab.
 */
export type HoroscopeChartType =
  | BaseChartType
  | 'SUN'
  | 'MOON'
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'D5'
  | 'D7'
  | 'D8'
  | 'D9'
  | 'D10'
  | 'D12'
  | 'D16'
  | 'D20'
  | 'D24'
  | 'D27'
  | 'D30'
  | 'D40'
  | 'D45'
  | 'D60';

/** Request body for the horo_chart_image endpoints. */
export interface HoroscopeChartPayload {
  day: number;
  month: number;
  year: number;
  hour: number;
  min: number;
  lat: number;
  lon: number;
  tzone: number;
  planetColor: string;
  signColor: string;
  lineColor: string;
  chartType: 'north';
  image_type: 'svg';
}

/** Response for the horo_chart_image endpoints. */
export interface HoroscopeChartResponse {
  svg?: string;
}

// ============================================
// Kundli (Birth Chart) endpoint types
// Mapped for the astrologyapi.com /v1/birth_details,
// /v1/basic_panchang, /v1/astro_details, /v1/planets and
// /v1/major_vdasha endpoints.
// ============================================

/** Response for POST /v1/birth_details. */
export interface BirthDetailsResponse {
  year?: number;
  month?: number;
  day?: number;
  hour?: number;
  minute?: number;
  latitude?: number;
  longitude?: number;
  timezone?: number;
  sunrise?: string;
  sunset?: string;
  ayanamsha?: number;
}

/** Response for POST /v1/basic_panchang. */
export interface BasicPanchangResponse {
  day?: string;
  tithi?: string;
  yog?: string;
  nakshatra?: string;
  karan?: string;
  sunrise?: string;
  sunset?: string;
}

/**
 * Response for POST /v1/astro_details.
 *
 * Field names keep the API's original casing (Varna, SignLord, ...) so the
 * values can be mapped directly into display cards.
 */
export interface AstroDetailsResponse {
  ascendant?: string;
  Varna?: string;
  Vashya?: string;
  Yoni?: string;
  Gan?: string;
  Nadi?: string;
  SignLord?: string;
  sign?: string;
  Naksahtra?: string;
  NaksahtraLord?: string;
  Charan?: number | string;
  Yog?: string;
  Karan?: string;
  Tithi?: string;
  yunja?: string;
  tatva?: string;
  name_alphabet?: string;
  paya?: string;
}

/** A single planetary position returned by POST /v1/planets. */
export interface PlanetPosition {
  id?: number;
  name?: string;
  fullDegree?: number;
  normDegree?: number;
  speed?: number;
  isRetro?: string | boolean;
  sign?: string;
  signLord?: string;
  nakshatra?: string;
  nakshatraLord?: string;
  nakshatra_pad?: number;
  house?: number;
  is_planet_set?: boolean;
  planet_awastha?: string;
}

/** A single Maha Vimshottari dasha period returned by POST /v1/major_vdasha. */
export interface MajorDashaPeriod {
  planet?: string;
  planet_id?: number;
  start?: string;
  end?: string;
}

// ============================================
// Kundli Dosha endpoints
// https://json.astrologyapi.com/v1/manglik
// https://json.astrologyapi.com/v1/kalsarpa_details
// https://json.astrologyapi.com/v1/pitra_dosha_report
// https://json.astrologyapi.com/v1/sadhesati_life_details
// https://json.astrologyapi.com/v1/sadhesati_current_status
// https://json.astrologyapi.com/v1/sadhesati_remedies
//
// All accept the same birth-details payload (AstrologyMuhurtaPayload).
// ============================================

/** Response from POST /v1/manglik (Manglik Dosha analysis). */
export interface ManglikResponse {
  is_present?: boolean;
  /** e.g. 'EFFECTIVE' | 'LESS_EFFECTIVE'. */
  manglik_status?: string;
  percentage_manglik_present?: number | string;
  percentage_manglik_after_cancellation?: number | string;
  manglik_report?: string;
  is_mars_manglik_cancelled?: boolean;
  manglik_present_rule?: {
    based_on_aspect?: string[];
    based_on_house?: string[];
  } | null;
  manglik_cancel_rule?: string[];
}

/** Response from POST /v1/kalsarpa_details (Kaal Sarp Dosha analysis). */
export interface KalsarpaResponse {
  present?: boolean;
  type?: string;
  name?: string;
  one_line?: string;
  /** `report.report` is an HTML string rendered as paragraphs. */
  report?: {
    house_id?: number | string;
    report?: string;
  } | null;
}

/**
 * Response from POST /v1/pitra_dosha_report (Pitra Dosha analysis).
 * The API mostly returns `is_pitri_dosha_present`; both spellings are
 * tolerated elsewhere.
 */
export interface PitraDoshaResponse {
  is_pitri_dosha_present?: boolean;
  is_pitra_dosha_present?: boolean;
  rules_matched?: string[];
  conclusion?: string;
  remedies?: Array<string | Record<string, unknown>>;
  effects?: Array<string | Record<string, unknown>>;
  what_is_pitri_dosha?: string;
}

/** A single Sade Sati lifecycle event from POST /v1/sadhesati_life_details. */
export interface SadhesatiLifeEvent {
  moon_sign?: string;
  saturn_sign?: string;
  is_saturn_retrograde?: boolean;
  /** One of SETTING_END | SETTING_START | PEAK_START | RISING_START | RISING_END. */
  type?: string;
  /** Epoch millisecond as a string. */
  millisecond?: string | number;
  /** dd-mm-yyyy. */
  date?: string;
  summary?: string;
}

/** POST /v1/sadhesati_life_details returns a chronological event array. */
export type SadhesatiLifeDetailsResponse = SadhesatiLifeEvent[];

/** Response from POST /v1/sadhesati_current_status. */
export interface SadhesatiCurrentStatusResponse {
  consideration_date?: string;
  is_saturn_retrograde?: boolean;
  moon_sign?: string;
  saturn_sign?: string;
  /** e.g. 'Yes, currently you are undergoing...'. */
  is_undergoing_sadhesati?: string | boolean;
  /** Whether Sade Sati is currently running. */
  sadhesati_status?: boolean;
  what_is_sadhesati?: string;
}

/** Response from POST /v1/sadhesati_remedies. */
export interface SadhesatiRemediesResponse {
  what_is_sadhesati?: string;
  remedies?: Array<string | Record<string, unknown>>;
}

// ============================================
// Match Making (Kundli Milan) endpoints
// https://json.astrologyapi.com/v1/match_making_report
// https://json.astrologyapi.com/v1/match_manglik_report
// https://json.astrologyapi.com/v1/match_astro_details
// https://json.astrologyapi.com/v1/match_obstructions
// https://json.astrologyapi.com/v1/match_ashtakoot_points
//
// All five accept the same two-person payload (m_* for the male, f_* for the
// female) and are meant to be requested in parallel.
// ============================================

/**
 * A birth place resolved from the place-of-birth search: the display name
 * plus the three values the Match Making API needs (lat / lon / timezone).
 *
 * The timezone is the UTC offset in hours at the birth moment, e.g. 5.5 for
 * IST. It is derived from the place, never from the device.
 */
export interface BirthPlace {
  /** Human readable place name (shown in the report header). */
  place: string;
  lat: number;
  lon: number;
  /** UTC offset in hours (e.g. 5.5 for IST, -5 for EST). */
  timezone: number;
  /** IANA timezone name when the lookup returned one, e.g. 'Asia/Kolkata'. */
  timezoneName?: string | null;
}

/** Common request body shared by every match_making_* endpoint. */
export interface MatchMakingPayload {
  m_day: number;
  m_month: number;
  m_year: number;
  m_hour: number;
  m_min: number;
  m_lat: number;
  m_lon: number;
  m_tzone: number;

  f_day: number;
  f_month: number;
  f_year: number;
  f_hour: number;
  f_min: number;
  f_lat: number;
  f_lon: number;
  f_tzone: number;
}

/**
 * A status flag as returned by the match endpoints. The API documents these
 * as `'Yes' | 'No' | '—'` but has also returned real booleans, so both are
 * accepted and normalised for display.
 */
export type MatchStatusFlag = boolean | string | number | null;

/** `ashtakoota` block of POST /v1/match_making_report. */
export interface MatchAshtakootaSummary {
  status?: MatchStatusFlag;
  received_points?: number | string | null;
  total_points?: number | string | null;
}

/** `manglik` block of POST /v1/match_making_report. */
export interface MatchManglikSummary {
  status?: MatchStatusFlag;
  male_percentage?: number | string | null;
  female_percentage?: number | string | null;
}

/** A simple present / absent flag block (rajju_dosha, vedha_dosha). */
export interface MatchDoshaFlag {
  status?: MatchStatusFlag;
}

/** Response from POST /v1/match_making_report (overview + conclusion). */
export interface MatchMakingReport {
  ashtakoota?: MatchAshtakootaSummary | null;
  manglik?: MatchManglikSummary | null;
  rajju_dosha?: MatchDoshaFlag | null;
  vedha_dosha?: MatchDoshaFlag | null;
  conclusion?: {
    match_report?: string | null;
  } | null;
}

/** Rules that make a party Manglik, grouped by aspect and by house. */
export interface MatchManglikPresentRule {
  based_on_aspect?: unknown[] | null;
  based_on_house?: unknown[] | null;
}

/** Manglik analysis for one party of the match. */
export interface MatchManglikAnalysis {
  manglik_present_rule?: MatchManglikPresentRule | null;
  manglik_cancel_rule?: unknown[] | null;
  is_mars_manglik_cancelled?: boolean | null;
  /** e.g. 'EFFECTIVE' | 'LESS_EFFECTIVE'. */
  manglik_status?: string | null;
  percentage_manglik_present?: number | string | null;
  percentage_manglik_after_cancellation?: number | string | null;
  manglik_report?: string | null;
  is_present?: boolean | null;
}

/** Manglik analysis of the male of the match. */
export type MaleManglikAnalysis = MatchManglikAnalysis;

/** Manglik analysis of the female of the match. */
export type FemaleManglikAnalysis = MatchManglikAnalysis;

/** Response from POST /v1/match_manglik_report. */
export interface MatchManglikReport {
  male?: MaleManglikAnalysis | null;
  female?: FemaleManglikAnalysis | null;
  conclusion?: {
    match?: boolean | null;
    report?: string | null;
  } | null;
}

/**
 * Per-party astrological birth details in a match report. Reuses the
 * /v1/astro_details shape, and tolerates the two nakshatra spellings the API
 * has used (`Naksahtra` and `Nakshatra`).
 */
export interface MatchAstroPartyDetails extends AstroDetailsResponse {
  Nakshatra?: string;
  NakshatraLord?: string;
}

/** Response from POST /v1/match_astro_details. */
export interface MatchAstroDetails {
  male_astro_details?: MatchAstroPartyDetails | null;
  female_astro_details?: MatchAstroPartyDetails | null;
}

/** Response from POST /v1/match_obstructions (Vedha / obstructions). */
export interface MatchObstructions {
  is_present?: boolean | null;
  vedha_report?: string | null;
  /** Either the vedha name (string) or a plain boolean flag. */
  vedha_name?: string | boolean | null;
}

/** A single Koota (Gun) of the Ashtakoota Milan score sheet. */
export interface Koota {
  description?: string | null;
  male_koot_attribute?: string | null;
  female_koot_attribute?: string | null;
  total_points?: number | null;
  received_points?: number | null;
}

/** Response from POST /v1/match_ashtakoot_points. */
export interface MatchAshtakootPoints {
  varna?: Koota | null;
  vashya?: Koota | null;
  tara?: Koota | null;
  yoni?: Koota | null;
  maitri?: Koota | null;
  gan?: Koota | null;
  bhakut?: Koota | null;
  nadi?: Koota | null;
  total?: {
    total_points?: number | null;
    received_points?: number | null;
    minimum_required?: number | null;
  } | null;
  conclusion?: {
    status?: MatchStatusFlag;
    report?: string | null;
  } | null;
}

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
// Every endpoint accepts the same minimal birth-details payload (name + day/month/year)
// and is independent of the others, so the caller fetches them in parallel.
// The report-style endpoints (report, fav_time, place_vastu, fasts_report, fav_lord,
// fav_mantra) all share the same `{title, description}` response shape.
// ============================================

/** Common request body shared by every numerlogy endpoint (name + DOB day/month/year). */
export interface NumeroRequestPayload {
  name: string;
  day: number;
  month: number;
  year: number;
}

/** Response from POST /v1/numero_prediction/daily. */
export interface NumeroPredictionResponse {
  prediction?: string;
  lucky_color?: string;
  lucky_number?: string;
  prediction_date?: string;
}

/** Response from POST /v1/numero_table. */
export interface NumeroTableResponse {
  name?: string;
  date?: string;
  destiny_number?: number | string;
  radical_number?: number | string;
  name_number?: number | string;
  evil_num?: string;
  fav_color?: string;
  fav_day?: string;
  fav_god?: string;
  fav_mantra?: string;
  fav_metal?: string;
  fav_stone?: string;
  fav_substone?: string;
  friendly_num?: string;
  neutral_num?: string;
  radical_num?: string;
  radical_ruler?: string;
}

/**
 * Shared response shape for the six report-style numerology endpoints
 * (numero_report, numero_fav_time, numero_place_vastu, numero_fasts_report,
 * numero_fav_lord, numero_fav_mantra). Each returns a title + description.
 */
export interface NumeroTitleDescriptionResponse {
  title?: string;
  description?: string;
}

// ============================================
// Lal Kitab endpoints
// https://json.astrologyapi.com/v1/lalkitab_horoscope
// https://json.astrologyapi.com/v1/lalkitab_debts
// https://json.astrologyapi.com/v1/lalkitab_houses
// https://json.astrologyapi.com/v1/lalkitab_planets
//
// All four accept the same birth-details payload (day, month, year, hour, min,
// lat, lon, tzone) and are independent of each other, so the caller requests
// them in parallel. Every field is optional: the API omits values it has nothing
// to say about, sends `"-"` for a blank slot, and returns `[]` for a list with
// no entries, so all of those have to be tolerated by the caller.
// ============================================

/** Request body shared by the four Lal Kitab endpoints. */
export type LalKitabRequestPayload = AstrologyMuhurtaPayload;

/**
 * One of the 12 signs returned by POST /v1/lalkitab_horoscope.
 *
 * `planet_degree` is only populated for signs that actually hold a planet, so
 * it must never be assumed present. Degrees come back as strings or numbers
 * depending on the entry, hence the loose element type.
 */
export interface LalKitabHoroscopeItem {
  sign?: number | string | null;
  sign_name?: string | null;
  /** Full planet names placed in the sign, e.g. `['Sun', 'Mars']`. */
  planet?: (string | number | null)[] | string | null;
  /** Chart abbreviations of the same planets, e.g. `['Su', 'Ma']`. */
  planet_small?: (string | number | null)[] | string | null;
  /** Degrees per planet, parallel to `planet`. Often empty or absent. */
  planet_degree?: (string | number | null)[] | string | number | null;
}

/** POST /v1/lalkitab_horoscope returns one entry per sign (12 in total). */
export type LalKitabHoroscopeResponse = LalKitabHoroscopeItem[];

/** One entry of POST /v1/lalkitab_debts. */
export interface LalKitabDebt {
  debt_name?: string | null;
  indications?: string | null;
  events?: string | null;
}

/** POST /v1/lalkitab_debts returns an array of debts. */
export type LalKitabDebtsResponse = LalKitabDebt[];

/**
 * One of the 12 houses returned by POST /v1/lalkitab_houses.
 *
 * `exalt` / `debilitated` arrive as a list, but the API has also been observed
 * sending a single string or `"-"`, so both shapes are accepted.
 */
export interface LalKitabHouse {
  khana_number?: number | string | null;
  maalik?: string | null;
  pakka_ghar?: string | null;
  kismat?: string | null;
  /** true when the house is "soya" (asleep). */
  soya?: boolean | string | number | null;
  exalt?: (string | null)[] | string | null;
  debilitated?: (string | null)[] | string | null;
}

/** POST /v1/lalkitab_houses returns one entry per house (12 in total). */
export type LalKitabHousesResponse = LalKitabHouse[];

/**
 * One entry of POST /v1/lalkitab_planets. The API returns every body including
 * Rahu and Ketu, so the caller must not assume only the seven classical
 * planets are present.
 */
export interface LalKitabPlanet {
  planet?: string | null;
  rashi?: string | null;
  soya?: boolean | string | number | null;
  /** e.g. ' NEUTRAL SIGN ' — trimmed by the caller. */
  position?: string | null;
  /** e.g. 'Malefic' | 'Benefic'. */
  nature?: string | null;
}

/** POST /v1/lalkitab_planets returns one entry per body. */
export type LalKitabPlanetsResponse = LalKitabPlanet[];

/** A single Char Dasha period (used by major and current responses). */
export interface DashaCharPeriod {
  sign_id?: number | string | null;
  sign_name?: string | null;
  /** Human-readable duration, e.g. '5 Years'. */
  duration?: string | number | null;
  start_date?: string | null;
  end_date?: string | null;
}

/** POST /v1/major_chardasha returns every major period sequentially. */
export type MajorCharDashaResponse = DashaCharPeriod[];

/** POST /v1/current_chardasha returns the running dasha breakdown. */
export interface CurrentCharDashaResponse {
  dasha_date?: string | null;
  major_dasha?: DashaCharPeriod | null;
  sub_dasha?: DashaCharPeriod | null;
  /** List of all active sub-sub (pratyantardasha) periods. */
  sub_sub_dasha?: DashaCharPeriod[] | null;
}

/** A single Yogini Dasha period (used by major and current responses). */
export interface DashaYoginiPeriod {
  dasha_id?: number | string | null;
  dasha_name?: string | null;
  /** String for current dasha periods, numeric years for major periods. */
  duration?: string | number | null;
  start_date?: string | null;
  end_date?: string | null;
  /** Milliseconds since epoch — kept for calculations/future use. */
  start_ms?: number | null;
  end_ms?: number | null;
}

/** POST /v1/major_yogini_dasha returns every major period sequentially. */
export type MajorYoginiDashaResponse = DashaYoginiPeriod[];

/** POST /v1/current_yogini_dasha returns the running dasha breakdown. */
export interface CurrentYoginiDashaResponse {
  major_dasha?: DashaYoginiPeriod | null;
  sub_dasha?: DashaYoginiPeriod | null;
  /** NOTE: single object for Yogini, unlike Char Dasha's array. */
  sub_sub_dasha?: DashaYoginiPeriod | null;
}

// ============================================
// Suggestions and Remedies endpoints
// https://json.astrologyapi.com/v1/basic_gem_suggestion
// https://json.astrologyapi.com/v1/puja_suggestion
// https://json.astrologyapi.com/v1/rudraksha_suggestion
//
// All three accept the shared birth-details payload
// (AstrologyMuhurtaPayload).
// ============================================

/** A single gemstone recommendation block (LIFE / BENEFIC / LUCKY). */
export interface GemSuggestionItem {
  name?: string | null;
  gem_key?: string | null;
  semi_gem?: string | null;
  wear_finger?: string | null;
  weight_caret?: string | null;
  wear_metal?: string | null;
  wear_day?: string | null;
  gem_deity?: string | null;
}

/** Response from POST /v1/basic_gem_suggestion. */
export interface BasicGemSuggestionResponse {
  LIFE?: GemSuggestionItem | null;
  BENEFIC?: GemSuggestionItem | null;
  LUCKY?: GemSuggestionItem | null;
}

/** A single entry of POST /v1/puja_suggestion.suggestions. */
export interface PujaSuggestionItem {
  status?: boolean | null;
  priority?: number | null;
  title?: string | null;
  puja_id?: string | null;
  summary?: string | null;
  one_line?: string | null;
}

/** Response from POST /v1/puja_suggestion. */
export interface PujaSuggestionResponse {
  summary?: string | null;
  suggestions?: PujaSuggestionItem[] | null;
}

/** Response from POST /v1/rudraksha_suggestion. */
export interface RudrakshaSuggestionResponse {
  img_url?: string | null;
  rudraksha_key?: string | null;
  name?: string | null;
  recommend?: string | null;
  detail?: string | null;
}

// ============================================
// KP (Krishnamurti Paddhati) endpoints
// https://json.astrologyapi.com/v1/kp_planets
// https://json.astrologyapi.com/v1/kp_house_significator
//
// Both accept the shared birth-details payload. Every field is optional so
// missing / null / empty values can be skipped in the UI.
// ============================================

/** Request body shared by KP endpoints. */
export type KpRequestPayload = AstrologyMuhurtaPayload;

/** One entry of POST /v1/kp_planets. */
export interface KpPlanet {
  planet_id?: number | string | null;
  planet_name?: string | null;
  /** Decimal degree; prefer formatted_degree when present. */
  degree?: number | string | null;
  formatted_degree?: string | null;
  is_retro?: boolean | string | number | null;
  norm_degree?: number | string | null;
  formatted_norm_degree?: string | null;
  house?: number | string | null;
  sign?: string | null;
  sign_lord?: string | null;
  nakshatra?: string | null;
  nakshatra_lord?: string | null;
  charan?: number | string | null;
  sub_lord?: string | null;
  sub_sub_lord?: string | null;
}

/** POST /v1/kp_planets returns one entry per planet (incl. Ascendant). */
export type KpPlanetsResponse = KpPlanet[];

/** One entry of POST /v1/kp_house_significator. */
export interface KpHouseSignificator {
  house_id?: number | string | null;
  significators?: (string | null)[] | string | null;
}

/** POST /v1/kp_house_significator returns one entry per house. */
export type KpHouseSignificatorResponse = KpHouseSignificator[];
