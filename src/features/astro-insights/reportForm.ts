import {
  defaultReportOptions,
  resolveReportConfig,
} from './astrologyReport.config';
import type {KundaliProduct} from './products';
import type {BirthPlace} from '../../services/api/astrologyApi/astrology.types';
import type {GenderValue} from '../free-services/utils/freeServiceForm';

export type ChartStyle = 'north_indian' | 'south_indian' | 'east_indian';
export type ReportLanguage = 'en' | 'hi';

export interface BirthInput {
  chartStyle: ChartStyle;
  language: ReportLanguage;
  name: string;
  gender: GenderValue | '';
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
  address: string;
}

export const initialBirth: BirthInput = {
  ...defaultReportOptions,
  name: '',
  gender: '',
  day: '',
  month: '',
  year: '',
  hour: '',
  minute: '',
  address: '',
};

export function birthMoment(input: BirthInput) {
  const parts = [input.year, input.month, input.day, input.hour, input.minute];
  if (!parts.every(part => /^\d+$/.test(part))) {
    return null;
  }
  const [year, month, day, hour, minute] = parts.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (
    year < 1900 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59
  ) {
    return null;
  }
  return date;
}

function validateBirth(
  input: BirthInput,
  location: BirthPlace | null,
  now = Date.now(),
) {
  if (!input.name.trim()) {
    return {error: 'Enter your name.'} as const;
  }
  if (!input.gender) {
    return {error: 'Select your gender.'} as const;
  }
  if (!input.day || !input.month || !input.year) {
    return {error: 'Select your complete date of birth.'} as const;
  }
  if (
    !input.hour ||
    !input.minute ||
    Number(input.hour) > 23 ||
    Number(input.minute) > 59
  ) {
    return {error: 'Select a valid 24-hour birth time.'} as const;
  }
  const moment = birthMoment(input);
  if (!moment) {
    return {error: 'Select a valid calendar date.'} as const;
  }
  if (
    !input.address.trim() ||
    !location ||
    !Number.isFinite(location.lat) ||
    Math.abs(location.lat) > 90 ||
    !Number.isFinite(location.lon) ||
    Math.abs(location.lon) > 180 ||
    !Number.isFinite(location.timezone)
  ) {
    return {error: 'Select a valid birth place.'} as const;
  }
  if (moment.getTime() - location.timezone * 3600000 > now) {
    return {error: 'Birth date and time cannot be in the future.'} as const;
  }
  return {
    details: {
      name: input.name.trim(),
      gender: input.gender,
      day: Number(input.day),
      month: Number(input.month),
      year: Number(input.year),
      hour: Number(input.hour),
      minute: Number(input.minute),
      address: input.address.trim(),
      ...location,
    },
  } as const;
}

interface ReportOptions {
  partner?: {input: BirthInput; location: BirthPlace | null};
  reportYear?: string;
}

// Local draft only. A future API adapter must serialize each operation separately.
export function prepareReport(
  product: KundaliProduct,
  input: BirthInput,
  location: BirthPlace | null,
  options: ReportOptions = {},
  now = Date.now(),
) {
  if (product.isActive !== true || !String(product.id ?? '').trim()) {
    return {error: 'This report is unavailable.'} as const;
  }
  const config = resolveReportConfig(product);
  const match = product.code === 'MATCHMAKING';
  const first = validateBirth(
    match ? {...input, gender: 'male'} : input,
    location,
    now,
  );
  if (!first.details) {
    return {error: (match ? 'Male partner — ' : '') + first.error} as const;
  }
  const base = {
    productId: product.id,
    product,
    ...(config.showChartStyle ? {chart_style: input.chartStyle} : {}),
    ...(config.showLanguage ? {language: input.language} : {}),
  };
  if (match) {
    const partner = options.partner;
    if (!partner) {
      return {error: 'Enter both partners’ birth details.'} as const;
    }
    const second = validateBirth(
      {...partner.input, gender: 'female'},
      partner.location,
      now,
    );
    if (!second.details) {
      return {error: 'Female partner — ' + second.error} as const;
    }
    return {
      payload: {...base, male: first.details, female: second.details},
    } as const;
  }
  const year = config.showVarshaphalYear ? options.reportYear?.trim() : '';
  if (year && !/^[1-9]\d{3}$/.test(year)) {
    return {error: 'Enter a four-digit report year.'} as const;
  }
  return {
    payload: {
      ...base,
      birthDetails: first.details,
      ...(year ? {reportYear: Number(year)} : {}),
    },
  } as const;
}
