import {
  canOpenMini,
  initialBirth,
  prepareMini,
} from '../src/features/astro-insights/miniHoroscope';

const product = {
  code: 'MINIHORO',
  isActive: true,
  id: 'from-api',
  name: 'Test',
  price: 438,
};
const form = {
  ...initialBirth,
  name: ' Test ',
  gender: 'male',
  day: '29',
  month: '02',
  year: '2000',
  hour: '00',
  minute: '00',
  address: 'Test City',
};
const location = {
  place: 'Test City',
  lat: 0,
  lon: 0,
  timezone: 5.5,
  timezoneName: 'Asia/Kolkata',
};

test('only enables active mini products with an ID', () => {
  expect(canOpenMini(product)).toBe(true);
  for (const change of [{code: 'OTHER'}, {isActive: false}, {id: ''}]) {
    expect(canOpenMini({...product, ...change})).toBe(false);
  }
});
test('prepares midnight on leap day with the selected API data and place', () => {
  expect(prepareMini(product, form, location).payload).toEqual({
    chart_style: 'NORTH_INDIAN',
    language: 'en',
    productId: product.id,
    product,
    birthDetails: {
      name: 'Test',
      gender: 'male',
      day: 29,
      month: 2,
      year: 2000,
      hour: 0,
      minute: 0,
      address: form.address,
      ...location,
    },
  });
});
test.each([
  {name: ' '},
  {gender: ''},
  {year: '1900'},
  {day: '31', month: '04'},
  {hour: ''},
  {minute: ''},
  {hour: '24'},
  {minute: '60'},
  {address: ' '},
])('rejects invalid input %j', change => {
  expect(
    prepareMini(product, {...form, ...change}, location).error,
  ).toBeTruthy();
});
test('requires verified coordinates and time zone', () => {
  for (const place of [
    null,
    {...location, lon: 190},
    {...location, timezone: NaN},
  ]) {
    expect(prepareMini(product, form, place).error).toBeTruthy();
  }
});
test('uses birth place offset when checking future times', () => {
  const now = Date.UTC(2000, 1, 28, 18, 30);
  expect(prepareMini(product, form, location, now).payload).toBeDefined();
  expect(prepareMini(product, form, location, now - 1).error).toBeTruthy();
});

test.each(['NORTH_INDIAN', 'SOUTH_INDIAN', 'EAST_INDIAN'])(
  'prepares %s in the selected language',
  chartStyle => {
    for (const language of ['en', 'hi']) {
      const input = {...form, chartStyle, language};
      expect(prepareMini(product, input, location).payload).toMatchObject({
        chart_style: chartStyle,
        language,
        productId: product.id,
      });
      expect(
        prepareMini(product, {...input, name: ''}, location).payload,
      ).toBeUndefined();
    }
  },
);
