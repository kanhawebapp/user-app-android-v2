import {
  emptyPartner,
  initialPreferences,
  prepareMatch,
  validatePartner,
} from '../src/features/astro-insights/matchmaking';
import {resolveReportConfig} from '../src/features/astro-insights/astrologyReport.config';

const male = {
  firstName: ' Arun ',
  lastName: ' Raj ',
  day: '29',
  month: '02',
  year: '2000',
  hour: '00',
  minute: '00',
  birthPlace: 'Rewari, Haryana, India',
};
const female = {
  firstName: ' Mira ',
  lastName: ' Roy ',
  day: '21',
  month: '11',
  year: '1997',
  hour: '23',
  minute: '59',
  birthPlace: 'Delhi, India',
};
const today = new Date(2026, 4, 25);
function review(m = male, f = female, p = initialPreferences) {
  return prepareMatch('selected-id', m, f, p, today);
}
test('matches the exact name-only contract and keeps the ID outside the payload', () => {
  expect(review().draft).toEqual({
    productId: 'selected-id',
    payload: {
      m_first_name: 'Arun',
      m_last_name: 'Raj',
      m_day: 29,
      m_month: 2,
      m_year: 2000,
      m_hour: 0,
      m_minute: 0,
      m_place: male.birthPlace,
      f_first_name: 'Mira',
      f_last_name: 'Roy',
      f_day: 21,
      f_month: 11,
      f_year: 1997,
      f_hour: 23,
      f_minute: 59,
      f_place: female.birthPlace,
      language: 'en',
      chart_style: 'NORTH_INDIAN',
      ashtakoot: true,
      dashakoot: true,
      papasamyam: false,
    },
  });
});
test('uses the matchmaking badge and action', () => {
  const config = resolveReportConfig({code: 'MATCHMAKING', name: 'Custom'});
  expect(config.badge).toBe('Compatibility & Marriage Astrology');
  expect(config.buttonText).toBe('REVIEW MATCH DETAILS');
});
test('shows every required group on both empty partners', () => {
  const result = review(emptyPartner, emptyPartner);
  expect(result.draft).toBeNull();
  expect(Object.keys(result.errors.male).sort()).toEqual([
    'birthPlace',
    'date',
    'firstName',
    'lastName',
    'time',
  ]);
  expect(result.errors.male).toEqual(result.errors.female);
});
test.each([
  [{firstName: '  '}, 'firstName'],
  [{lastName: ' '}, 'lastName'],
  [{day: ''}, 'date'],
  [{month: ''}, 'date'],
  [{year: ''}, 'date'],
  [{year: '1900'}, 'date'],
  [{day: '31', month: '04'}, 'date'],
  [{year: '2026', month: '05', day: '26'}, 'date'],
  [{hour: ''}, 'time'],
  [{minute: ''}, 'time'],
  [{hour: '24'}, 'time'],
  [{minute: '60'}, 'time'],
  [{hour: '-1'}, 'time'],
  [{minute: 'ab'}, 'time'],
  [{birthPlace: '   '}, 'birthPlace'],
])('validates each partner independently for %j', (change, key) => {
  const invalid = {...male, ...change};
  const result = review(invalid);
  expect(result.errors.male[key]).toBeTruthy();
  expect(result.errors.female).toEqual({});
  expect(result.draft).toBeNull();
  const swapped = review(male, invalid);
  expect(swapped.errors.female[key]).toBeTruthy();
  expect(swapped.errors.male).toEqual({});
  expect(swapped.draft).toBeNull();
});
test('today is allowed', () => {
  expect(
    validatePartner({...male, year: '2026', month: '05', day: '25'}, today),
  ).toEqual({});
});
test.each(['language', 'chartStyle'])('requires %s', key => {
  const result = review(male, female, {...initialPreferences, [key]: ''});
  expect(result.draft).toBeNull();
  expect(result.errors[key]).toBeTruthy();
});
test.each(['NORTH_INDIAN', 'SOUTH_INDIAN', 'EAST_INDIAN'])(
  'keeps independent flags and Hindi with %s',
  chartStyle => {
    const compatibility = {ashtakoot: false, dashakoot: true, papasamyam: true};
    const {draft} = review(male, female, {
      language: 'hi',
      chartStyle,
      compatibility,
    });
    expect(draft.payload).toMatchObject({
      ...compatibility,
      language: 'hi',
      chart_style: chartStyle,
    });
  },
);
