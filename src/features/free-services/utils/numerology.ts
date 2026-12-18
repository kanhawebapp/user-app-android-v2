/**
 * Numerology view-model normalizer.
 *
 * Maps the eight raw numerlogy API responses (each wrapped in an AsyncResult
 * so loading / error / missing-data can be surfaced per card) into a flat list
 * of display sections for NumerologyView.
 *
 * The section order mirrors the requested UI:
 *  1. Today's Prediction (+ lucky color + lucky number + prediction date)
 *  2. Name / Date of Birth
 *  3. Destiny / Radical / Name Number
 *  4. Evil / Friendly / Neutral Numbers
 *  5. Favourite Color / God / Metal / Stone / Substone / Day / Mantra
 *  6. What the Number Says About You
 *  7. Favourable Time
 *  8. Favourable Place Vastu
 *  9. Fast Vrata
 * 10. Favourable Lord
 * 11. Favourable Gayatri Mantra
 */

import type {IconProps} from '../../../components/Icon/iconType';
import type {InfoItem} from '../components/InfoCard';
import type {AsyncResult} from '../hooks/asyncTypes';
import type {
  NumeroPredictionResponse,
  NumeroTableResponse,
  NumeroTitleDescriptionResponse,
} from '../../../services/api/astrologyApi/astrology.types';

/** A single favourable-time / fav-lord / fav-mantra style report card. */
export interface NumerologyReportSection {
  kind: 'report';
  key: string;
  title: string;
  icon: IconProps;
  description: string | null;
  loading: boolean;
  error: any;
}

/** A label/value information card (numbers, favourites, lucky color…). */
export interface NumerologyInfoSection {
  kind: 'info';
  key: string;
  title: string;
  icon: IconProps;
  items: InfoItem[];
  loading: boolean;
  error: any;
}

/** The "Today's Prediction" card: a paragraph plus lucky color / number. */
export interface NumerologyPredictionSection {
  kind: 'prediction';
  key: string;
  title: string;
  icon: IconProps;
  description: string | null;
  items: InfoItem[];
  loading: boolean;
  error: any;
}

export type NumerologySection =
  | NumerologyPredictionSection
  | NumerologyInfoSection
  | NumerologyReportSection;

export interface NumerologyResponses {
  prediction: AsyncResult<NumeroPredictionResponse>;
  table: AsyncResult<NumeroTableResponse>;
  report: AsyncResult<NumeroTitleDescriptionResponse>;
  favTime: AsyncResult<NumeroTitleDescriptionResponse>;
  placeVastu: AsyncResult<NumeroTitleDescriptionResponse>;
  fastsReport: AsyncResult<NumeroTitleDescriptionResponse>;
  favLord: AsyncResult<NumeroTitleDescriptionResponse>;
  favMantra: AsyncResult<NumeroTitleDescriptionResponse>;
}

const MATERIAL = 'MaterialIcons' as const;

const reportLabel = (fallback: string, apiTitle?: string): string =>
  apiTitle?.trim() || fallback;

/** Treats blank strings as missing so empty rows are never rendered. */
const present = (
  value: string | number | null | undefined,
): string | number | null => {
  if (typeof value === 'string') {
    return value.trim() || null;
  }
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
};

const asText = (value: string | null | undefined): string | null =>
  typeof value === 'string' ? value.trim() || null : null;

/** Builds the full set of display sections from the eight API results. */
export const buildNumerologySections = (
  responses: NumerologyResponses,
): NumerologySection[] => {
  const prediction = responses.prediction;
  const table = responses.table;
  const report = responses.report;
  const favTime = responses.favTime;
  const placeVastu = responses.placeVastu;
  const fastsReport = responses.fastsReport;
  const favLord = responses.favLord;
  const favMantra = responses.favMantra;

  const predictionData = prediction.data;
  const tableData = table.data;

  const predictionItems: InfoItem[] = [
    {label: 'Lucky Color', value: present(predictionData?.lucky_color)},
    {label: 'Lucky Number', value: present(predictionData?.lucky_number)},
    {label: 'Prediction Date', value: present(predictionData?.prediction_date)},
  ];

  const detailItems: InfoItem[] = [
    {label: 'Name', value: present(tableData?.name)},
    {label: 'Date of Birth', value: present(tableData?.date)},
  ];

  const numberItems: InfoItem[] = [
    {label: 'Destiny Number', value: present(tableData?.destiny_number)},
    {
      label: 'Radical Number',
      value:
        present(tableData?.radical_number) ?? present(tableData?.radical_num),
    },
    {label: 'Name Number', value: present(tableData?.name_number)},
  ];

  const evilNeutralItems: InfoItem[] = [
    {label: 'Evil Numbers', value: present(tableData?.evil_num)},
    {label: 'Friendly Numbers', value: present(tableData?.friendly_num)},
    {label: 'Neutral Numbers', value: present(tableData?.neutral_num)},
  ];

  const favoriteItems: InfoItem[] = [
    {label: 'Favourite Color', value: present(tableData?.fav_color)},
    {label: 'Favourite God', value: present(tableData?.fav_god)},
    {label: 'Favourite Metal', value: present(tableData?.fav_metal)},
    {label: 'Favourite Stone', value: present(tableData?.fav_stone)},
    {label: 'Favourite Substone', value: present(tableData?.fav_substone)},
    {label: 'Favourite Day', value: present(tableData?.fav_day)},
    {label: 'Favourite Mantra', value: present(tableData?.fav_mantra)},
    {label: 'Radical Ruler', value: present(tableData?.radical_ruler)},
  ];

  const sections: NumerologySection[] = [
    {
      kind: 'prediction',
      key: 'numerology-prediction',
      title: "Today's Prediction",
      icon: {name: 'wb-sunny', library: MATERIAL},
      description: asText(predictionData?.prediction),
      items: predictionItems,
      loading: prediction.loading,
      error: prediction.error,
    },
    {
      kind: 'info',
      key: 'numerology-details',
      title: 'Numerology Details',
      icon: {name: 'person', library: MATERIAL},
      items: detailItems,
      loading: table.loading,
      error: table.error,
    },
    {
      kind: 'info',
      key: 'numerology-numbers',
      title: 'Numbers',
      icon: {name: 'tag', library: MATERIAL},
      items: numberItems,
      loading: table.loading,
      error: table.error,
    },
    {
      kind: 'info',
      key: 'numerology-evil-neutral',
      title: 'Evil / Friendly / Neutral Numbers',
      icon: {name: 'balance', library: MATERIAL},
      items: evilNeutralItems,
      loading: table.loading,
      error: table.error,
    },
    {
      kind: 'info',
      key: 'numerology-favorites',
      title: 'Favourites',
      icon: {name: 'star', library: MATERIAL},
      items: favoriteItems,
      loading: table.loading,
      error: table.error,
    },
    {
      kind: 'report',
      key: 'numerology-report',
      title: reportLabel('What the Number Says About You', report.data?.title),
      icon: {name: 'menu-book', library: MATERIAL},
      description: asText(report.data?.description),
      loading: report.loading,
      error: report.error,
    },
    {
      kind: 'report',
      key: 'numerology-fav-time',
      title: reportLabel('Favourable Time', favTime.data?.title),
      icon: {name: 'access-time', library: MATERIAL},
      description: asText(favTime.data?.description),
      loading: favTime.loading,
      error: favTime.error,
    },
    {
      kind: 'report',
      key: 'numerology-place-vastu',
      title: reportLabel('Favourable Place Vastu', placeVastu.data?.title),
      icon: {name: 'house', library: MATERIAL},
      description: asText(placeVastu.data?.description),
      loading: placeVastu.loading,
      error: placeVastu.error,
    },
    {
      kind: 'report',
      key: 'numerology-fasts',
      title: reportLabel('Fast Vrata', fastsReport.data?.title),
      icon: {name: 'festival', library: MATERIAL},
      description: asText(fastsReport.data?.description),
      loading: fastsReport.loading,
      error: fastsReport.error,
    },
    {
      kind: 'report',
      key: 'numerology-fav-lord',
      title: reportLabel('Favourable Lord', favLord.data?.title),
      icon: {name: 'account-balance', library: MATERIAL},
      description: asText(favLord.data?.description),
      loading: favLord.loading,
      error: favLord.error,
    },
    {
      kind: 'report',
      key: 'numerology-fav-mantra',
      title: reportLabel('Favourable Gayatri Mantra', favMantra.data?.title),
      icon: {name: 'music-note', library: MATERIAL},
      description: asText(favMantra.data?.description),
      loading: favMantra.loading,
      error: favMantra.error,
    },
  ];

  return sections;
};

/** Returns true when a section has no content to display. */
export const isNumerologySectionEmpty = (
  section: NumerologySection,
): boolean => {
  if (section.error) {
    return false;
  }
  switch (section.kind) {
    case 'prediction':
      return !section.description && section.items.every(i => !i.value);
    case 'info':
      return section.items.every(i => !i.value);
    case 'report':
      return !section.description;
    default:
      return true;
  }
};
