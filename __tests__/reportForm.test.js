import {
  REPORT_CONFIG,
  resolveReportConfig,
} from '../src/features/astro-insights/astrologyReport.config';
import {
  initialBirth,
  prepareReport,
} from '../src/features/astro-insights/reportForm';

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

test('prepares midnight on leap day with the selected API data and place', () => {
  expect(prepareReport(product, form, location).payload).toEqual({
    chart_style: 'north_indian',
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
    prepareReport(product, {...form, ...change}, location).error,
  ).toBeTruthy();
});
test('requires verified coordinates and time zone', () => {
  for (const place of [
    null,
    {...location, lon: 190},
    {...location, timezone: NaN},
  ]) {
    expect(prepareReport(product, form, place).error).toBeTruthy();
  }
});
test('uses birth place offset when checking future times', () => {
  const now = Date.UTC(2000, 1, 28, 18, 30);
  expect(prepareReport(product, form, location, {}, now).payload).toBeDefined();
  expect(
    prepareReport(product, form, location, {}, now - 1).error,
  ).toBeTruthy();
});

test.each(['north_indian', 'south_indian', 'east_indian'])(
  'prepares %s in the selected language',
  chartStyle => {
    for (const language of ['en', 'hi']) {
      const input = {...form, chartStyle, language};
      expect(prepareReport(product, input, location).payload).toMatchObject({
        chart_style: chartStyle,
        language,
        productId: product.id,
      });
      expect(
        prepareReport(product, {...input, name: ''}, location).payload,
      ).toBeUndefined();
    }
  },
);

test.each([
  'MINIHORO',
  'GEMREPORT',
  'BASICHORO',
  'VARSHAPHAL',
  'PRONUMEROREPORT',
  'PROHORO',
  'PREKUNDALIREPORT',
  'NEW',
])('supports individual product %s', code => {
  const selected = {...product, code};
  expect(prepareReport(selected, form, location).payload.product).toEqual(
    selected,
  );
  expect(resolveReportConfig(selected).badge).toBeTruthy();
  expect(
    prepareReport({...selected, isActive: false}, form, location).error,
  ).toBeTruthy();
});
test('uses both partner records and rejects incomplete second records', () => {
  const selected = {...product, code: 'MATCHMAKING'};
  const partner = {
    input: {...form, name: 'Partner'},
    location: {...location, timezone: -3},
  };
  expect(prepareReport(selected, form, location).error).toBeTruthy();
  expect(
    prepareReport(selected, form, location, {
      partner: {...partner, location: null},
    }).error,
  ).toBeTruthy();
  expect(
    prepareReport(selected, form, location, {partner}).payload,
  ).toMatchObject({
    male: {name: 'Test', timezone: 5.5},
    female: {name: 'Partner', timezone: -3},
  });
});
test('only includes valid optional report years for Varshaphal', () => {
  const selected = {...product, code: 'VARSHAPHAL'};
  expect(
    prepareReport(selected, form, location, {reportYear: '22'}).error,
  ).toBeTruthy();
  expect(
    prepareReport(selected, form, location, {reportYear: '2027'}).payload
      .reportYear,
  ).toBe(2027);
  expect(
    prepareReport(product, form, location, {reportYear: '2027'}).payload
      .reportYear,
  ).toBeUndefined();
});
test('maps all badges and handles missing or inherited codes safely', () => {
  const badges = Object.keys(REPORT_CONFIG).map(
    code => resolveReportConfig({...product, code}).badge,
  );
  expect(new Set(badges).size).toBe(8);
  for (const code of [null, 'toString', '__proto__', 'FUTURE']) {
    const selected = {...product, name: 'Sample Report', code};
    const config = resolveReportConfig(selected);
    expect(config.heading).toBe('Personalized Sample Report');
    expect(config.showChartStyle).toBe(false);
    expect(config.showLanguage).toBe(false);
    const {payload} = prepareReport(selected, form, location);
    expect(payload).not.toHaveProperty('chart_style');
    expect(payload).not.toHaveProperty('language');
  }
});
test('omits hidden controls from the draft', () => {
  const selected = {...product, code: 'PRONUMEROREPORT'};
  expect(prepareReport(selected, form, location).payload).not.toHaveProperty(
    'chart_style',
  );
  expect(initialBirth.chartStyle).toBe('north_indian');
});
