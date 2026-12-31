import {graphqlRequest} from '../src/services/api/graphql.client';
import {
  getActiveReports,
  getReportById,
  reportImageUrl,
} from '../src/features/astro-insights/products';

jest.mock('../src/services/api/graphql.client', () => ({
  graphqlRequest: jest.fn(),
}));

test('requests the catalog and retains only complete active products', async () => {
  const product = {id: 'sample', name: 'Sample', price: 0, isActive: true};
  graphqlRequest.mockResolvedValueOnce({
    getKundaliProducts: {
      data: [
        product,
        null,
        {...product, isActive: false},
        {...product, price: null},
      ],
    },
  });
  expect(await getActiveReports()).toEqual([product]);
  expect(graphqlRequest).toHaveBeenCalledWith(
    'GetKundaliProducts',
    expect.stringContaining('getKundaliProducts'),
    {},
  );
});

test.each([null, {}, {getKundaliProducts: {data: null}}])(
  'handles missing rows %p',
  async response => {
    graphqlRequest.mockResolvedValueOnce(response);
    expect(await getActiveReports()).toEqual([]);
  },
);

test('allows the screen to distinguish request failures from empty data', async () => {
  graphqlRequest.mockRejectedValueOnce(new Error('offline'));
  await expect(getActiveReports()).rejects.toThrow('offline');
});

test('uses the fallback for missing and placeholder images', () => {
  expect(reportImageUrl(null)).toBeNull();
  expect(reportImageUrl('www.example.com')).toBeNull();
  expect(reportImageUrl('https://example.com/art.png')).toBe(
    'https://example.com/art.png',
  );
  expect(reportImageUrl('/media/art.png')).toMatch(/\/media\/art.png$/);
});

test('resolves a selected ID from the current active listing without a second request', async () => {
  const product = {id: 'current', name: 'Current', price: 123, isActive: true};
  graphqlRequest.mockClear();
  graphqlRequest.mockResolvedValueOnce({
    getKundaliProducts: {
      data: [{...product, id: 'inactive', isActive: false}, product],
    },
  });
  await getActiveReports();
  expect(await getReportById(product.id)).toEqual(product);
  expect(await getReportById('inactive')).toBeUndefined();
  expect(graphqlRequest).toHaveBeenCalledTimes(1);
  graphqlRequest.mockResolvedValueOnce({getKundaliProducts: {data: []}});
  await getActiveReports();
  expect(await getReportById(product.id)).toBeUndefined();
});
