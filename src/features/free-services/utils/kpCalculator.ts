/**
 * KP Calculator view-model helpers.
 *
 * Normalises kp_planets and kp_house_significator responses into display
 * models without hardcoding planets or houses. Missing / null / "-" values
 * become null or empty lists so the UI can skip them.
 */

import type {
  AstrologyMuhurtaPayload,
  KpHouseSignificator,
  KpHouseSignificatorResponse,
  KpPlanet,
  KpPlanetsResponse,
} from '../../../services/api/astrologyApi/astrology.types';
import {resolveBirthDetailsPayload} from './birthDetails';
import {toBoolean, toDisplayList} from './doshaReport';

export type KpSection = 'planets' | 'houses';

export const KP_SECTION_KEYS: KpSection[] = ['planets', 'houses'];

export const KP_ENDPOINTS: Record<KpSection, string> = {
  planets: 'kp_planets',
  houses: 'kp_house_significator',
};

const toNullableText = (value: unknown): string | null => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' || trimmed === '-' ? null : trimmed;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  return null;
};

const isUnusableRecord = (value: unknown): boolean =>
  !value || typeof value !== 'object' || Array.isArray(value);

export interface KpPlanetView {
  key: string;
  planetId: string | null;
  name: string;
  degree: string | null;
  retro: string | null;
  house: string | null;
  sign: string | null;
  signLord: string | null;
  nakshatra: string | null;
  nakshatraLord: string | null;
  charan: string | null;
  subLord: string | null;
}

const toDegreeDisplay = (item: KpPlanet): string | null => {
  const formatted = toNullableText(item.formatted_degree);
  if (formatted) {
    return formatted;
  }
  const raw = item.degree;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw.toFixed(4);
  }
  return toNullableText(raw);
};

const toRetroDisplay = (value: unknown): string | null => {
  const flag = toBoolean(value);
  if (flag === null || flag === undefined) {
    return toNullableText(value);
  }
  return flag ? 'Yes' : 'No';
};

export const normalizeKpPlanets = (
  response: KpPlanetsResponse | null | undefined,
): KpPlanetView[] => {
  if (!Array.isArray(response)) {
    return [];
  }

  return response
    .filter((item): item is KpPlanet => !isUnusableRecord(item))
    .map((item, index) => {
      const name = toNullableText(item.planet_name);
      const planetId = toNullableText(item.planet_id);

      return {
        key: `${planetId ?? 'planet'}-${name ?? index}`,
        planetId,
        name: name ?? '—',
        degree: toDegreeDisplay(item),
        retro: toRetroDisplay(item.is_retro),
        house: toNullableText(item.house),
        sign: toNullableText(item.sign),
        signLord: toNullableText(item.sign_lord),
        nakshatra: toNullableText(item.nakshatra),
        nakshatraLord: toNullableText(item.nakshatra_lord),
        charan: toNullableText(item.charan),
        subLord: toNullableText(item.sub_lord),
      };
    });
};

export const isKpPlanetsEmpty = (planets: KpPlanetView[] | null): boolean =>
  !planets || planets.length === 0;

export interface KpHouseView {
  key: string;
  houseId: string;
  significators: string[];
  isEmpty: boolean;
}

export const normalizeKpHouses = (
  response: KpHouseSignificatorResponse | null | undefined,
): KpHouseView[] => {
  if (!Array.isArray(response)) {
    return [];
  }

  return response
    .filter((item): item is KpHouseSignificator => !isUnusableRecord(item))
    .map((item, index) => {
      const houseId = toNullableText(item.house_id) ?? String(index + 1);
      const significators = toDisplayList(item.significators).filter(
        value => value !== '-',
      );

      return {
        key: `house-${houseId}`,
        houseId,
        significators,
        isEmpty: significators.length === 0,
      };
    });
};

export const isKpHousesEmpty = (houses: KpHouseView[] | null): boolean =>
  !houses || houses.length === 0;

export const resolveKpInput = (
  result: any,
): AstrologyMuhurtaPayload | null => resolveBirthDetailsPayload(result);
