import {REPORT_CONFIG} from './astrologyReport.config';
import type {ReportLanguage} from './reportForm';
import type {KundaliProduct} from './products';

export interface PartnerBirthDetails {
  firstName: string;
  lastName: string;
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
  birthPlace: string;
}

export type ChartStyle = 'NORTH_INDIAN' | 'SOUTH_INDIAN' | 'EAST_INDIAN';
export interface CompatibilityOptions {
  ashtakoot: boolean;
  dashakoot: boolean;
  papasamyam: boolean;
}
export interface MatchPreferences {
  language: ReportLanguage;
  chartStyle: ChartStyle;
  compatibility: CompatibilityOptions;
}
export const chartOptions: Record<ChartStyle, string> = {
  NORTH_INDIAN: 'North Indian',
  SOUTH_INDIAN: 'South Indian',
  EAST_INDIAN: 'East Indian',
};
export const languageOptions: Record<ReportLanguage, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
};
export const emptyPartner: PartnerBirthDetails = {
  firstName: '',
  lastName: '',
  day: '',
  month: '',
  year: '',
  hour: '',
  minute: '',
  birthPlace: '',
};
export const initialPreferences: MatchPreferences = {
  language: 'en',
  chartStyle: REPORT_CONFIG.MATCHMAKING.chartStyle.toUpperCase() as ChartStyle,
  compatibility: {ashtakoot: true, dashakoot: true, papasamyam: false},
};
export type PartnerErrors = Partial<
  Record<'firstName' | 'lastName' | 'date' | 'time' | 'birthPlace', string>
>;

export function validatePartner(
  value: PartnerBirthDetails,
  today = new Date(),
) {
  const errors: PartnerErrors = {};
  const {firstName, lastName, birthPlace, day, month, year, hour, minute} =
    value;
  if (!firstName.trim()) {
    errors.firstName = 'Enter first name.';
  }
  if (!lastName.trim()) {
    errors.lastName = 'Enter last name.';
  }
  if (!birthPlace.trim()) {
    errors.birthPlace = 'Select a birth place from the suggestions.';
  }
  if (!day || !month || !year) {
    errors.date = 'Select day, month and year.';
  } else {
    const d = Number(day),
      m = Number(month),
      y = Number(year);
    const date = new Date(y, m - 1, d);
    if (
      !/^\d{4}$/.test(year) ||
      !/^\d{1,2}$/.test(day) ||
      !/^\d{1,2}$/.test(month) ||
      date.getFullYear() !== y ||
      date.getMonth() !== m - 1 ||
      date.getDate() !== d
    ) {
      errors.date = 'Select a valid calendar date.';
    } else if (date > today) {
      errors.date = 'Birth date cannot be in the future.';
    }
  }
  if (!hour || !minute) {
    errors.time = 'Select hour and minute.';
  } else if (
    !/^\d{1,2}$/.test(hour) ||
    Number(hour) > 23 ||
    !/^\d{1,2}$/.test(minute) ||
    Number(minute) > 59
  ) {
    errors.time = 'Select an hour from 00 to 23 and a minute from 00 to 59.';
  }
  return errors;
}

export function validatePreferences({language, chartStyle}: MatchPreferences) {
  return {
    language: Object.prototype.hasOwnProperty.call(languageOptions, language)
      ? undefined
      : 'Select a report language.',
    chartStyle: Object.prototype.hasOwnProperty.call(chartOptions, chartStyle)
      ? undefined
      : 'Select a chart style.',
  };
}

// Local review draft. The current GraphQL input still requires extra fields.
export function prepareMatch(
  productId: KundaliProduct['id'],
  male: PartnerBirthDetails,
  female: PartnerBirthDetails,
  preferences: MatchPreferences,
  today = new Date(),
) {
  const {language, chartStyle, compatibility} = preferences;
  const errors = {
    male: validatePartner(male, today),
    female: validatePartner(female, today),
    ...validatePreferences(preferences),
  };
  if (
    Object.keys(errors.male).length ||
    Object.keys(errors.female).length ||
    errors.language ||
    errors.chartStyle
  ) {
    return {errors, draft: null};
  }
  const payload = {
    m_first_name: male.firstName.trim(),
    m_last_name: male.lastName.trim(),
    m_day: Number(male.day),
    m_month: Number(male.month),
    m_year: Number(male.year),
    m_hour: Number(male.hour),
    m_minute: Number(male.minute),
    m_place: male.birthPlace,
    f_first_name: female.firstName.trim(),
    f_last_name: female.lastName.trim(),
    f_day: Number(female.day),
    f_month: Number(female.month),
    f_year: Number(female.year),
    f_hour: Number(female.hour),
    f_minute: Number(female.minute),
    f_place: female.birthPlace,
    language,
    chart_style: chartStyle,
    ashtakoot: compatibility.ashtakoot,
    dashakoot: compatibility.dashakoot,
    papasamyam: compatibility.papasamyam,
  };
  return {errors, draft: {productId, payload}};
}
