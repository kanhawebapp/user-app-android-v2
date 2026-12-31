import {graphqlRequest} from '../../services/api/graphql.client';
import {API_BASE_URL} from '../../constants/api.constants';

export interface KundaliProduct {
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
    data?: (KundaliProduct | null)[] | null;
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

// Reuse the last successful listing when navigating by ID.
let catalog: KundaliProduct[] | undefined;

export async function getReportById(id: KundaliProduct['id']) {
  const products = catalog ?? (await getActiveReports());
  return products.find(product => product.id === id);
}

export async function getActiveReports(): Promise<KundaliProduct[]> {
  const response = await graphqlRequest<ProductsResponse>(
    'GetKundaliProducts',
    query,
    {},
  );
  const rows = response?.getKundaliProducts?.data;
  if (!Array.isArray(rows)) {
    catalog = [];
    return catalog;
  }
  catalog = rows.filter(
    (item): item is KundaliProduct =>
      item?.isActive === true &&
      !!String(item.id ?? '').trim() &&
      !!item.name?.trim() &&
      item.price != null &&
      String(item.price).trim() !== '' &&
      Number.isFinite(Number(item.price)),
  );
  return catalog;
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
