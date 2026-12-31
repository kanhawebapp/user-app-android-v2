import type {ReportProduct} from './products';
import type {BirthPlace} from '../../services/api/astrologyApi/astrology.types';
import type {GenderValue} from '../free-services/utils/freeServiceForm';

export const canOpenMini = (product: ReportProduct) =>
  product.isActive === true &&
  product.code === 'MINIHORO' &&
  !!String(product.id ?? '').trim();

export type ChartStyle = 'NORTH_INDIAN' | 'SOUTH_INDIAN' | 'EAST_INDIAN';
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
  chartStyle: 'NORTH_INDIAN',
  language: 'en',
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

export function prepareMini(
  product: ReportProduct,
  input: BirthInput,
  location: BirthPlace | null,
  now = Date.now(),
) {
  if (!canOpenMini(product)) {
    return {error: 'This report is unavailable.'} as const;
  }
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
    payload: {
      chart_style: input.chartStyle,
      language: input.language,
      productId: product.id,
      product,
      birthDetails: {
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
    },
  } as const;
}
