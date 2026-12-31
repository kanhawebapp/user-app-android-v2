import {graphqlRequest} from '../../services/api/graphql.client';
import {API_BASE_URL} from '../../constants/api.constants';

export interface ReportProduct {
  id: string | number;
  name: string;
  image?: string | null;
  price: string | number;
  isActive: boolean;
  code?: string | null;
  category?: string | null;
  description?: string | null;
}

interface ProductsResponse {
  getKundaliProducts?: {
    data?: (ReportProduct | null)[] | null;
    totalCount?: number;
  } | null;
}

const query = `
  query GetKundaliProducts {
    getKundaliProducts {
      data {
        id
        name
        code
        category
        description
        image
        price
        isActive
        __typename
      }
      totalCount
      __typename
    }
  }
`;

export async function getActiveReports(): Promise<ReportProduct[]> {
  const response = await graphqlRequest<ProductsResponse>(
    'GetKundaliProducts',
    query,
    {},
  );
  const rows = response?.getKundaliProducts?.data;
  if (!Array.isArray(rows)) {
    return [];
  }
  return rows.filter(
    (item): item is ReportProduct =>
      item?.isActive === true &&
      item.id != null &&
      !!item.name?.trim() &&
      item.price != null &&
      String(item.price).trim() !== '' &&
      Number.isFinite(Number(item.price)),
  );
}

export function reportImageUrl(image?: string | null) {
  const path = image?.trim();
  if (!path || /^(?:https?:\/\/)?www\.[^/]+\/?$/i.test(path)) {
    return null;
  }
  if (/^https?:\/\/[^/\s]+/i.test(path)) {
    return path;
  }
  if (/^[\w-]+:|^\/\/|\s/.test(path)) {
    return null;
  }
  const base = __DEV__ ? API_BASE_URL.DEVELOPMENT : API_BASE_URL.PRODUCTION;
  return base + path.replace(/^\/+/, '');
}
