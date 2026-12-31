import type {KundaliProduct} from './products';

export const defaultReportOptions = {
  chartStyle: 'north_indian',
  language: 'en',
} as const;

function presentation(
  badge: string,
  formDescription: string,
  options: {
    showChartStyle?: boolean;
    showLanguage?: boolean;
    showVarshaphalYear?: boolean;
    formHeading?: string;
    heading?: string;
    buttonText?: string;
    modalHeading?: string;
  } = {},
) {
  return {
    ...options,
    badge,
    formDescription,
    formHeading: options.formHeading ?? 'Enter Your Birth Details',
    showChartStyle: options.showChartStyle ?? true,
    showLanguage: options.showLanguage ?? true,
    showVarshaphalYear: options.showVarshaphalYear ?? false,
  };
}

export const REPORT_CONFIG = {
  MINIHORO: presentation(
    'Quick & Personalized Astrology Insights',
    'Enter your birth details for a concise personal horoscope.',
  ),
  GEMREPORT: presentation(
    'Gemstones & Vedic Astrology',
    'Enter your birth details to personalize your gemstone report.',
    {showChartStyle: false},
  ),
  BASICHORO: presentation(
    'Your Astrology Basics',
    'Use your birth date, local time and place to personalize your basic horoscope.',
  ),
  VARSHAPHAL: presentation(
    'Your Year in Astrology',
    'Add your birth details and optionally choose the year you want to explore.',
    {showVarshaphalYear: true},
  ),
  PRONUMEROREPORT: presentation(
    'Your Personal Numerology',
    'Enter your name and birth details for your numerology report.',
    {showChartStyle: false},
  ),
  PROHORO: presentation(
    'Your Professional Horoscope',
    'Provide your birth date, time and place for your professional horoscope.',
  ),
  MATCHMAKING: {
    code: 'MATCHMAKING',
    name: 'Match Making Report',
    heading: 'Personalized Kundli Match Making Report',
    badge: 'Compatibility & Marriage Astrology',
    formHeading: "Enter Both Partners' Birth Details",
    formDescription:
      'Provide accurate birth details of both partners to receive a comprehensive Kundli matching analysis.',
    buttonText: 'REVIEW MATCH DETAILS',
    modalHeading: 'Your Premium Kundli Match Making Report',
    showChartStyle: true,
    showLanguage: true,
    showVarshaphalYear: false,
    chartStyle: 'north_indian',
  } as const,
  PREKUNDALIREPORT: presentation(
    'Your Personal Vedic Kundali',
    'Enter your birth details and choose your preferred Kundali chart style.',
  ),
};

const fallback = presentation(
  'Personalized Astrology Insights',
  'Enter your birth details to personalize this report.',
  {showChartStyle: false, showLanguage: false},
);

export function resolveReportConfig(
  product: Pick<KundaliProduct, 'code' | 'name'>,
) {
  const reportConfig =
    product.code &&
    Object.prototype.hasOwnProperty.call(REPORT_CONFIG, product.code)
      ? REPORT_CONFIG[product.code as keyof typeof REPORT_CONFIG]
      : fallback;
  const name = product.name.trim();
  const title = /\breport$/i.test(name) ? name : name + ' Report';
  return {
    ...reportConfig,
    heading: reportConfig.heading ?? 'Personalized ' + title,
    buttonText:
      reportConfig.buttonText ??
      'GENERATE ' +
        (product.code === 'MATCHMAKING' ? title : name).toUpperCase(),
    modalHeading: reportConfig.modalHeading ?? title,
  };
}
