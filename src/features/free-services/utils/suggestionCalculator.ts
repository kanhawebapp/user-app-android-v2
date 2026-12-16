import type {
  AstrologyMuhurtaPayload,
  BasicGemSuggestionResponse,
  GemSuggestionItem,
  PujaSuggestionItem,
  PujaSuggestionResponse,
  RudrakshaSuggestionResponse,
} from '../../../services/api/astrologyApi/astrology.types';
import {resolveBirthDetailsPayload} from './birthDetails';

export type SuggestionCalculatorKind =
  | 'gem'
  | 'puja'
  | 'rudraksha'
  | 'lalkitab'
  | 'kp'
  | 'kaalsarp'
  | 'pitradosha'
  | 'sadhesati'
  | 'manglik';

export const isSuggestionCalculatorKind = (
  value: unknown,
): value is SuggestionCalculatorKind =>
  value === 'gem' ||
  value === 'puja' ||
  value === 'rudraksha' ||
  value === 'lalkitab' ||
  value === 'kp' ||
  value === 'kaalsarp' ||
  value === 'pitradosha' ||
  value === 'sadhesati' ||
  value === 'manglik';

export const getSuggestionCalculatorTitle = (
  kind: SuggestionCalculatorKind,
): string => {
  switch (kind) {
    case 'gem':
      return 'Gemstones Calculator';
    case 'puja':
      return 'Puja & Anusthan Calculator';
    case 'rudraksha':
      return 'Rudraksha Calculator';
    case 'lalkitab':
      return 'Lal Kitab Calculator';
    case 'kp':
      return 'KP Calculator';
    case 'kaalsarp':
      return 'Kaal Sarp Calculator';
    case 'pitradosha':
      return 'Pitra Dosha Calculator';
    case 'sadhesati':
      return 'Sadhe Sati Calculator';
    case 'manglik':
      return 'Manglik Dosha';
    default:
      return 'Astrology Calculator';
  }
};

export const getSuggestionSubmitLabel = (
  kind: SuggestionCalculatorKind,
): string => {
  switch (kind) {
    case 'gem':
      return 'GET GEMSTONE RECOMMENDATION';
    case 'puja':
      return 'GET PUJA RECOMMENDATION';
    case 'rudraksha':
      return 'GET RUDRAKSHA RECOMMENDATION';
    case 'lalkitab':
      return 'GET LAL KITAB REPORT';
    case 'kp':
      return 'GET KP REPORT';
    case 'kaalsarp':
      return 'GET KAAL SARP REPORT';
    case 'pitradosha':
      return 'GET PITRA DOSHA REPORT';
    case 'sadhesati':
      return 'GET SADHE SATI REPORT';
    case 'manglik':
      return 'GET MANGLIK DOSHA REPORT';
    default:
      return 'GET RECOMMENDATION';
  }
};

export const SUGGESTION_FORM_TITLE = 'Enter Your Birth Details';

export const SUGGESTION_FORM_DESCRIPTION =
  'Your details remain secure and are used only for your personalized calculation.';

export const resolveSuggestionPayload = (
  result: any,
): AstrologyMuhurtaPayload | null => resolveBirthDetailsPayload(result);

export type GemSuggestionCard = {
  key: keyof BasicGemSuggestionResponse;
  item: GemSuggestionItem;
};

/** Keeps LIFE / BENEFIC / LUCKY sections that the API actually returned. */
export const mapGemSuggestionCards = (
  data: BasicGemSuggestionResponse | null | undefined,
): GemSuggestionCard[] => {
  if (!data) {
    return [];
  }
  const keys: Array<keyof BasicGemSuggestionResponse> = [
    'LIFE',
    'BENEFIC',
    'LUCKY',
  ];

  return keys
    .map(key => {
      const item = data[key];
      if (!item || typeof item !== 'object') {
        return null;
      }
      return {key, item};
    })
    .filter(Boolean) as GemSuggestionCard[];
};

/** Returns suggestions exactly as provided by the API (no status filtering). */
export const mapPujaSuggestionItems = (
  data: PujaSuggestionResponse | null | undefined,
): PujaSuggestionItem[] => {
  if (!Array.isArray(data?.suggestions)) {
    return [];
  }
  return data!.suggestions!.filter(item => item && typeof item === 'object');
};

export const hasRudrakshaSuggestion = (
  data: RudrakshaSuggestionResponse | null | undefined,
): boolean =>
  Boolean(
    data &&
      (data.name ||
        data.recommend ||
        data.detail ||
        data.rudraksha_key ||
        data.img_url),
  );
