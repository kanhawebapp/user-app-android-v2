import axios from 'axios';

import {
  getAstroDetails,
  getBasicPanchang,
  getBirthDetails,
  getCurrentCharDasha,
  getCurrentYoginiDasha,
  getDailyNakshatraPrediction,
  getGeneralAscendantReport,
  getGeneralNakshatraReport,
  getHoroscopeChart,
  getLalKitabDebts,
  getLalKitabHouses,
  getLalKitabHoroscope,
  getLalKitabPlanets,
  getMajorCharDasha,
  getMajorVdasha,
  getMajorYoginiDasha,
  getMatchAshtakootPoints,
  getMatchAstroDetails,
  getMatchMakingReport,
  getMatchManglikReport,
  getMatchObstructions,
  getNextNakshatraPrediction,
  getNumeroFastsReport,
  getNumeroFavLord,
  getNumeroFavMantra,
  getNumeroFavTime,
  getNumeroPlaceVastu,
  getNumeroPredictionDaily,
  getNumeroReport,
  getNumeroTable,
  getPlanets,
  getPreviousNakshatraPrediction,
  normalizeHoroscopeChartResponse,
  resolveBirthPlace,
} from '../src/services/api/astrologyApi/astrology.api';
import type {
  AstrologyMuhurtaPayload,
  HoroscopeChartPayload,
  MatchMakingPayload,
} from '../src/services/api/astrologyApi/astrology.types';
import {useAppStore} from '../src/stores/app.store';

jest.mock('axios', () => ({
  create: jest.fn(() => ({
    request: jest.fn(),
    interceptors: {request: {use: jest.fn()}},
  })),
  get: jest.fn(),
}));

const mockCreate = axios.create as jest.MockedFunction<typeof axios.create>;

const getRequestMock = () => {
  const client = mockCreate.mock.results[0]?.value;
  return (client as {request: jest.Mock}).request;
};

const PAYLOAD: HoroscopeChartPayload = {
  day: 10,
  month: 5,
  year: 1990,
  hour: 19,
  min: 55,
  lat: 19.2056,
  lon: 25.2056,
  tzone: 5.5,
  planetColor: '#ff0000',
  signColor: '#ff0000',
  lineColor: '#ff0000',
  chartType: 'north',
  image_type: 'svg',
};

describe('normalizeHoroscopeChartResponse', () => {
  it('wraps a raw SVG string (chalit response shape)', () => {
    expect(normalizeHoroscopeChartResponse('<svg>chalit</svg>')).toEqual({
      svg: '<svg>chalit</svg>',
    });
  });

  it('passes through a wrapped svg object (D9 response shape)', () => {
    expect(normalizeHoroscopeChartResponse({svg: '<svg>d9</svg>'})).toEqual({
      svg: '<svg>d9</svg>',
    });
  });

  it('returns an empty object for an empty string', () => {
    expect(normalizeHoroscopeChartResponse('')).toEqual({});
  });

  it('returns an empty object for non-svg data', () => {
    expect(normalizeHoroscopeChartResponse(null)).toEqual({});
    expect(normalizeHoroscopeChartResponse({status: 200})).toEqual({});
    expect(normalizeHoroscopeChartResponse(123)).toEqual({});
  });
});

describe('getHoroscopeChart', () => {
  it('calls the chalit endpoint and normalizes a raw string response', async () => {
    getRequestMock().mockResolvedValueOnce({data: '<svg>chalit</svg>'});

    const result = await getHoroscopeChart('chalit', PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: '/v1/horo_chart_image/chalit',
      }),
    );
    expect(result).toEqual({svg: '<svg>chalit</svg>'});
  });

  it('calls the D9 endpoint and passes through the wrapped response', async () => {
    getRequestMock().mockResolvedValueOnce({data: {svg: '<svg>d9</svg>'}});

    const result = await getHoroscopeChart('D9', PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/v1/horo_chart_image/D9',
      }),
    );
    expect(result).toEqual({svg: '<svg>d9</svg>'});
  });

  it('throws a formatted error when the request fails', async () => {
    getRequestMock().mockRejectedValueOnce({
      response: {status: 500, data: 'Server exploded'},
    });

    await expect(getHoroscopeChart('chalit', PAYLOAD)).rejects.toThrow(
      'Astrology API request failed',
    );
  });
});

describe('Kundli (Birth Chart) endpoints', () => {
  const BASIC_PAYLOAD: AstrologyMuhurtaPayload = {
    day: 10,
    month: 5,
    year: 1990,
    hour: 19,
    min: 55,
    lat: 19.2056,
    lon: 25.2056,
    tzone: 5.5,
  };

  it('getBirthDetails calls /v1/birth_details with the shared payload', async () => {
    getRequestMock().mockResolvedValueOnce({data: {year: 1990, month: 5}});

    const result = await getBirthDetails(BASIC_PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: '/v1/birth_details',
      }),
    );
    expect(result).toEqual({year: 1990, month: 5});
  });

  it('getBasicPanchang calls /v1/basic_panchang', async () => {
    getRequestMock().mockResolvedValueOnce({data: {day: 'Wednesday'}});

    const result = await getBasicPanchang(BASIC_PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({url: '/v1/basic_panchang'}),
    );
    expect(result).toEqual({day: 'Wednesday'});
  });

  it('getAstroDetails calls /v1/astro_details', async () => {
    getRequestMock().mockResolvedValueOnce({data: {ascendant: 'Leo'}});

    const result = await getAstroDetails(BASIC_PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({url: '/v1/astro_details'}),
    );
    expect(result).toEqual({ascendant: 'Leo'});
  });

  it('getPlanets calls /v1/planets and returns the planet list', async () => {
    const planets = [{name: 'Sun', house: 9}];
    getRequestMock().mockResolvedValueOnce({data: planets});

    const result = await getPlanets(BASIC_PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({url: '/v1/planets'}),
    );
    expect(result).toEqual(planets);
  });

  it('getMajorVdasha calls /v1/major_vdasha and returns the dasha list', async () => {
    const dashas = [{planet: 'Ketu', start: '2-5-1994  14:7'}];
    getRequestMock().mockResolvedValueOnce({data: dashas});

    const result = await getMajorVdasha(BASIC_PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({url: '/v1/major_vdasha'}),
    );
    expect(result).toEqual(dashas);
  });

  it('throws a formatted error for failed kundli requests', async () => {
    getRequestMock().mockRejectedValueOnce({
      response: {status: 401, data: {error: 'Unauthorized'}},
    });

    await expect(getPlanets(BASIC_PAYLOAD)).rejects.toThrow(
      'Astrology API request failed',
    );
  });
});

describe('Match Making (Kundli Milan) endpoints', () => {
  const MATCH_PAYLOAD: MatchMakingPayload = {
    m_day: 10,
    m_month: 5,
    m_year: 1990,
    m_hour: 21,
    m_min: 30,
    m_lat: 28.6139,
    m_lon: 77.209,
    m_tzone: 5.5,
    f_day: 22,
    f_month: 11,
    f_year: 1992,
    f_hour: 6,
    f_min: 15,
    f_lat: 19.076,
    f_lon: 72.8777,
    f_tzone: 5.5,
  };

  const callExpectations: {
    name: string;
    run: () => Promise<unknown>;
    url: string;
  }[] = [
    {
      name: 'getMatchMakingReport',
      run: () => getMatchMakingReport(MATCH_PAYLOAD),
      url: '/v1/match_making_report',
    },
    {
      name: 'getMatchManglikReport',
      run: () => getMatchManglikReport(MATCH_PAYLOAD),
      url: '/v1/match_manglik_report',
    },
    {
      name: 'getMatchAstroDetails',
      run: () => getMatchAstroDetails(MATCH_PAYLOAD),
      url: '/v1/match_astro_details',
    },
    {
      name: 'getMatchObstructions',
      run: () => getMatchObstructions(MATCH_PAYLOAD),
      url: '/v1/match_obstructions',
    },
    {
      name: 'getMatchAshtakootPoints',
      run: () => getMatchAshtakootPoints(MATCH_PAYLOAD),
      url: '/v1/match_ashtakoot_points',
    },
  ];

  it.each(callExpectations)(
    '$name posts the shared payload to $url and returns the response',
    async ({run, url}) => {
      getRequestMock().mockResolvedValueOnce({data: {ok: true}});

      const result = await run();

      expect(getRequestMock()).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'POST',
          url,
          data: expect.stringContaining('m_day=10'),
        }),
      );
      expect(result).toEqual({ok: true});
    },
  );

  it.each(callExpectations)(
    '$name requests the report in English',
    async ({run}) => {
      getRequestMock().mockResolvedValueOnce({data: {}});

      await run();

      expect(getRequestMock()).toHaveBeenCalledWith(
        expect.objectContaining({
          headers: expect.objectContaining({'Accept-Language': 'en'}),
        }),
      );
    },
  );

  it('throws a formatted error when a match request fails', async () => {
    getRequestMock().mockRejectedValueOnce({
      response: {status: 500, data: 'Server exploded'},
    });

    await expect(getMatchMakingReport(MATCH_PAYLOAD)).rejects.toThrow(
      'Astrology API request failed',
    );
  });
});

describe('Daily Nakshatra prediction endpoints', () => {
  const BASIC_PAYLOAD: AstrologyMuhurtaPayload = {
    day: 10,
    month: 5,
    year: 1990,
    hour: 19,
    min: 55,
    lat: 19.2056,
    lon: 25.2056,
    tzone: 5.5,
  };

  const RESPONSE = {
    birth_moon_sign: 'Cancer',
    birth_moon_nakshatra: 'Punarvasu',
    prediction: {
      health: 'Health',
      emotions: 'Emotions',
      profession: 'Profession',
      luck: 'Luck',
      personal_life: 'Personal life',
      travel: 'Travel',
    },
    prediction_date: '10 May 1990',
  };

  const getRequestMock = () => {
    const client = mockCreate.mock.results[0]?.value;
    return (client as {request: jest.Mock}).request;
  };

  beforeEach(() => {
    getRequestMock().mockReset();
  });

  it('getPreviousNakshatraPrediction POSTs to the previous-day path', async () => {
    getRequestMock().mockResolvedValueOnce({data: RESPONSE});

    const result = await getPreviousNakshatraPrediction(BASIC_PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: '/v1/daily_nakshatra_prediction/previous',
        data: 'day=10&month=5&year=1990&hour=19&min=55&lat=19.2056&lon=25.2056&tzone=5.5',
      }),
    );
    expect(result).toEqual(RESPONSE);
  });

  it('getDailyNakshatraPrediction POSTs to the current-day path', async () => {
    getRequestMock().mockResolvedValueOnce({data: RESPONSE});

    const result = await getDailyNakshatraPrediction(BASIC_PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: '/v1/daily_nakshatra_prediction',
        data: 'day=10&month=5&year=1990&hour=19&min=55&lat=19.2056&lon=25.2056&tzone=5.5',
      }),
    );
    expect(result).toEqual(RESPONSE);
  });

  it('getNextNakshatraPrediction POSTs to the next-day path', async () => {
    getRequestMock().mockResolvedValueOnce({data: RESPONSE});

    const result = await getNextNakshatraPrediction(BASIC_PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: '/v1/daily_nakshatra_prediction/next',
        data: 'day=10&month=5&year=1990&hour=19&min=55&lat=19.2056&lon=25.2056&tzone=5.5',
      }),
    );
    expect(result).toEqual(RESPONSE);
  });

  it('requests content in the app language and shares the existing auth client', async () => {
    getRequestMock().mockResolvedValue({data: RESPONSE});

    await getPreviousNakshatraPrediction(BASIC_PAYLOAD);
    await getDailyNakshatraPrediction(BASIC_PAYLOAD);
    await getNextNakshatraPrediction(BASIC_PAYLOAD);

    // All three calls go through the one pre-configured authenticated client,
    // so no request adds its own credentials.
    expect(mockCreate).toHaveBeenCalledTimes(1);
    getRequestMock().mock.calls.forEach(([config]) => {
      expect(config.headers).toEqual(
        expect.objectContaining({'Accept-Language': 'en'}),
      );
      expect(config.auth).toBeUndefined();
    });
  });

  it('sends the selected app language on all three endpoints', async () => {
    getRequestMock().mockResolvedValue({data: RESPONSE});
    useAppStore.setState({language: 'hi'});

    try {
      await getPreviousNakshatraPrediction(BASIC_PAYLOAD);
      await getDailyNakshatraPrediction(BASIC_PAYLOAD);
      await getNextNakshatraPrediction(BASIC_PAYLOAD);
    } finally {
      useAppStore.setState({language: 'en'});
    }

    getRequestMock().mock.calls.forEach(([config]) => {
      expect(config.headers).toEqual(
        expect.objectContaining({'Accept-Language': 'hi'}),
      );
    });
  });

  it('never sends the prediction date in the request body', async () => {
    getRequestMock().mockResolvedValue({data: RESPONSE});

    await getNextNakshatraPrediction(BASIC_PAYLOAD);

    const [config] = getRequestMock().mock.calls[0];
    expect(config.data.split('&').sort()).toEqual([
      'day=10',
      'hour=19',
      'lat=19.2056',
      'lon=25.2056',
      'min=55',
      'month=5',
      'tzone=5.5',
      'year=1990',
    ]);
  });
});

describe('Numerology endpoints', () => {
  const NUMERO_PAYLOAD = {name: 'Ari', day: 10, month: 5, year: 1990};

  const getRequestMock = () => {
    const client = mockCreate.mock.results[0]?.value;
    return (client as {request: jest.Mock}).request;
  };

  beforeEach(() => {
    getRequestMock().mockReset();
  });

  it('keeps the daily prediction in English and localises the other seven', async () => {
    getRequestMock().mockResolvedValue({data: {}});
    useAppStore.setState({language: 'mr'});

    try {
      await getNumeroPredictionDaily(NUMERO_PAYLOAD);
      await getNumeroTable(NUMERO_PAYLOAD);
      await getNumeroReport(NUMERO_PAYLOAD);
      await getNumeroFavTime(NUMERO_PAYLOAD);
      await getNumeroPlaceVastu(NUMERO_PAYLOAD);
      await getNumeroFastsReport(NUMERO_PAYLOAD);
      await getNumeroFavLord(NUMERO_PAYLOAD);
      await getNumeroFavMantra(NUMERO_PAYLOAD);
    } finally {
      useAppStore.setState({language: 'en'});
    }

    const calls = getRequestMock().mock.calls.map(([config]) => [
      config.url,
      config.headers['Accept-Language'],
    ]);
    expect(calls).toEqual([
      ['/v1/numero_prediction/daily', 'en'],
      ['/v1/numero_table', 'ma'],
      ['/v1/numero_report', 'ma'],
      ['/v1/numero_fav_time', 'ma'],
      ['/v1/numero_place_vastu', 'ma'],
      ['/v1/numero_fasts_report', 'ma'],
      ['/v1/numero_fav_lord', 'ma'],
      ['/v1/numero_fav_mantra', 'ma'],
    ]);
    getRequestMock().mock.calls.forEach(([config]) => {
      expect(config.data).toBe('name=Ari&day=10&month=5&year=1990');
    });
  });
});

describe('Ascendant Report endpoints', () => {
  const BASIC_PAYLOAD: AstrologyMuhurtaPayload = {
    day: 10,
    month: 5,
    year: 1990,
    hour: 19,
    min: 55,
    lat: 19.2056,
    lon: 25.2056,
    tzone: 5.5,
  };

  const ASCENDANT_RESPONSE = {
    asc_report: {ascendant: 'Virgo', report: 'Your Ascendant is...'},
  };
  const NAKSHATRA_RESPONSE = {
    physical: ['Strong and agile.'],
    character: ['Optimistic.'],
  };

  beforeEach(() => {
    getRequestMock().mockReset();
  });

  it('getGeneralAscendantReport POSTs the birth details to the ascendant path', async () => {
    getRequestMock().mockResolvedValueOnce({data: ASCENDANT_RESPONSE});

    const result = await getGeneralAscendantReport(BASIC_PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: '/v1/general_ascendant_report',
        data: 'day=10&month=5&year=1990&hour=19&min=55&lat=19.2056&lon=25.2056&tzone=5.5',
      }),
    );
    expect(result).toEqual(ASCENDANT_RESPONSE);
  });

  it('getGeneralNakshatraReport POSTs the birth details to the nakshatra path', async () => {
    getRequestMock().mockResolvedValueOnce({data: NAKSHATRA_RESPONSE});

    const result = await getGeneralNakshatraReport(BASIC_PAYLOAD);

    expect(getRequestMock()).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: '/v1/general_nakshatra_report',
        data: 'day=10&month=5&year=1990&hour=19&min=55&lat=19.2056&lon=25.2056&tzone=5.5',
      }),
    );
    expect(result).toEqual(NAKSHATRA_RESPONSE);
  });

  it('requests both reports in English through the authenticated client', async () => {
    getRequestMock().mockResolvedValue({data: {}});

    await getGeneralAscendantReport(BASIC_PAYLOAD);
    await getGeneralNakshatraReport(BASIC_PAYLOAD);

    // Both calls go through the one pre-configured client, so no request adds
    // its own credentials.
    expect(mockCreate).toHaveBeenCalledTimes(1);
    getRequestMock().mock.calls.forEach(([config]) => {
      expect(config.headers).toEqual(
        expect.objectContaining({'Accept-Language': 'en'}),
      );
      expect(config.auth).toBeUndefined();
    });
  });

  it('sends only the eight birth-detail values in the request body', async () => {
    getRequestMock().mockResolvedValue({data: {}});

    await getGeneralAscendantReport(BASIC_PAYLOAD);

    const [config] = getRequestMock().mock.calls[0];
    expect(config.data.split('&').sort()).toEqual([
      'day=10',
      'hour=19',
      'lat=19.2056',
      'lon=25.2056',
      'min=55',
      'month=5',
      'tzone=5.5',
      'year=1990',
    ]);
  });

  it('throws a formatted error when a report request fails', async () => {
    getRequestMock().mockRejectedValueOnce({
      response: {status: 500, data: 'Server exploded'},
    });

    await expect(getGeneralAscendantReport(BASIC_PAYLOAD)).rejects.toThrow(
      'Astrology API request failed',
    );
  });
});

describe('resolveBirthPlace', () => {
  const mockGeocode = (response: unknown) => {
    (axios.get as jest.Mock).mockResolvedValueOnce({data: response});
  };

  beforeEach(() => {
    (axios.get as jest.Mock).mockReset();
  });

  it('geocodes the place and derives the offset for the birth moment', async () => {
    // Asia/Kolkata has been UTC+5:30 with no daylight saving since 1945.
    mockGeocode([
      {
        lat: '28.6139',
        lon: '77.209',
        display_name: 'Delhi, India',
      },
    ]);
    mockGeocode({timezone: 'Asia/Kolkata', utc_offset_seconds: 19800});

    const place = await resolveBirthPlace(
      'Delhi',
      new Date(1990, 4, 10, 21, 30),
    );

    expect(place).toEqual({
      place: 'Delhi, India',
      lat: 28.6139,
      lon: 77.209,
      timezone: 5.5,
      timezoneName: 'Asia/Kolkata',
    });
  });

  it('queries the timezone of the resolved coordinates', async () => {
    mockGeocode([{lat: '19.076', lon: '72.8777', display_name: 'Mumbai'}]);
    mockGeocode({timezone: 'Asia/Kolkata'});

    await resolveBirthPlace('Mumbai', new Date(1992, 10, 22, 6, 15));

    expect(axios.get).toHaveBeenLastCalledWith(
      expect.stringContaining('latitude=19.076'),
      expect.anything(),
    );
  });

  it('rejects when the place has no coordinates', async () => {
    mockGeocode([{lat: 'not-a-number', lon: 'nope', display_name: 'Nowhere'}]);

    await expect(resolveBirthPlace('Nowhere')).rejects.toThrow(
      'No coordinates found for the selected address.',
    );
  });

  it('fails instead of falling back to the device timezone', async () => {
    mockGeocode([{lat: '28.6139', lon: '77.209', display_name: 'Delhi'}]);
    (axios.get as jest.Mock).mockRejectedValueOnce(new Error('offline'));

    await expect(resolveBirthPlace('Delhi')).rejects.toThrow(
      'Unable to resolve the timezone of the selected birth place.',
    );
  });

  it('uses the offset in force at the birth moment, not the current one', async () => {
    // London was UTC+0 in January 1990 and UTC+1 (BST) in July 1990, and the
    // device running this test is on UTC+5:30, so a device-derived offset
    // could not produce either value.
    mockGeocode([{lat: '51.5074', lon: '-0.1278', display_name: 'London'}]);

    mockGeocode({timezone: 'Europe/London', utc_offset_seconds: 0});
    const winter = await resolveBirthPlace(
      'London',
      new Date(1990, 0, 15, 12, 0),
    );

    mockGeocode([{lat: '51.5074', lon: '-0.1278', display_name: 'London'}]);
    mockGeocode({timezone: 'Europe/London', utc_offset_seconds: 3600});
    const summer = await resolveBirthPlace(
      'London',
      new Date(1990, 6, 15, 12, 0),
    );

    expect(winter.timezone).toBe(0);
    expect(summer.timezone).toBe(1);
  });

  it('fails when the timezone lookup returns nothing usable', async () => {
    mockGeocode([{lat: '28.6139', lon: '77.209', display_name: 'Delhi'}]);
    mockGeocode({});

    await expect(resolveBirthPlace('Delhi')).rejects.toThrow(
      'Unable to resolve the timezone of the selected birth place.',
    );
  });
});

describe('Lal Kitab endpoints', () => {
  // The four reports share the plain Kundli birth-details payload.
  const LAL_KITAB_PAYLOAD: AstrologyMuhurtaPayload = {
    day: 10,
    month: 5,
    year: 1990,
    hour: 19,
    min: 55,
    lat: 19.2056,
    lon: 25.2056,
    tzone: 5.5,
  };
  const LAL_KITAB_RESPONSE = [{name: 'entry'}];

  beforeEach(() => {
    getRequestMock().mockReset();
  });

  it.each([
    ['Horoscope', getLalKitabHoroscope, '/v1/lalkitab_horoscope'],
    ['Debts', getLalKitabDebts, '/v1/lalkitab_debts'],
    ['Houses', getLalKitabHouses, '/v1/lalkitab_houses'],
    ['Planets', getLalKitabPlanets, '/v1/lalkitab_planets'],
  ])(
    'getLalKitab%s POSTs the birth details to %s',
    async (_name, request, url) => {
      getRequestMock().mockResolvedValueOnce({data: LAL_KITAB_RESPONSE});

      const result = await request(LAL_KITAB_PAYLOAD);

      expect(getRequestMock()).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'POST',
          url,
          data: 'day=10&month=5&year=1990&hour=19&min=55&lat=19.2056&lon=25.2056&tzone=5.5',
        }),
      );
      expect(result).toEqual(LAL_KITAB_RESPONSE);
    },
  );

  it('requests English content and shares the existing auth client', async () => {
    getRequestMock().mockResolvedValue({data: LAL_KITAB_RESPONSE});

    await getLalKitabHoroscope(LAL_KITAB_PAYLOAD);
    await getLalKitabDebts(LAL_KITAB_PAYLOAD);
    await getLalKitabHouses(LAL_KITAB_PAYLOAD);
    await getLalKitabPlanets(LAL_KITAB_PAYLOAD);

    // All four calls go through the one pre-configured authenticated client, so
    // no request adds its own credentials.
    expect(mockCreate).toHaveBeenCalledTimes(1);
    getRequestMock().mock.calls.forEach(([config]) => {
      expect(config.headers).toEqual(
        expect.objectContaining({'Accept-Language': 'en'}),
      );
      expect(config.auth).toBeUndefined();
    });
  });

  it('surfaces a failed request without leaking server internals', async () => {
    getRequestMock().mockRejectedValueOnce({
      response: {status: 401, data: {message: 'Unauthorized'}},
    });

    await expect(getLalKitabHoroscope(LAL_KITAB_PAYLOAD)).rejects.toThrow(
      'Astrology API request failed (401)',
    );
  });
});

describe('Char / Yogini Dasha endpoints', () => {
  // The four Dasha reports share the plain Kundli birth-details payload.
  const DASHA_PAYLOAD: AstrologyMuhurtaPayload = {
    day: 10,
    month: 5,
    year: 1990,
    hour: 19,
    min: 55,
    lat: 19.2056,
    lon: 25.2056,
    tzone: 5.5,
  };
  const DASHA_RESPONSE = [{name: 'entry'}];

  beforeEach(() => {
    getRequestMock().mockReset();
  });

  it.each([
    ['MajorChar', getMajorCharDasha, '/v1/major_chardasha'],
    ['CurrentChar', getCurrentCharDasha, '/v1/current_chardasha'],
    ['MajorYogini', getMajorYoginiDasha, '/v1/major_yogini_dasha'],
    ['CurrentYogini', getCurrentYoginiDasha, '/v1/current_yogini_dasha'],
  ])(
    'get%sDasha POSTs the birth details to %s',
    async (_name, request, url) => {
      getRequestMock().mockResolvedValueOnce({data: DASHA_RESPONSE});

      const result = await request(DASHA_PAYLOAD);

      expect(getRequestMock()).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'POST',
          url,
          data: 'day=10&month=5&year=1990&hour=19&min=55&lat=19.2056&lon=25.2056&tzone=5.5',
        }),
      );
      expect(result).toEqual(DASHA_RESPONSE);
    },
  );

  it('requests English content and shares the existing auth client', async () => {
    getRequestMock().mockResolvedValue({data: DASHA_RESPONSE});

    await getMajorCharDasha(DASHA_PAYLOAD);
    await getCurrentCharDasha(DASHA_PAYLOAD);
    await getMajorYoginiDasha(DASHA_PAYLOAD);
    await getCurrentYoginiDasha(DASHA_PAYLOAD);

    // All four calls go through the one pre-configured authenticated client, so
    // no request adds its own credentials.
    expect(mockCreate).toHaveBeenCalledTimes(1);
    getRequestMock().mock.calls.forEach(([config]) => {
      expect(config.headers).toEqual(
        expect.objectContaining({'Accept-Language': 'en'}),
      );
      expect(config.auth).toBeUndefined();
    });
  });

  it('surfaces a failed request without leaking server internals', async () => {
    getRequestMock().mockRejectedValueOnce({
      response: {status: 500, data: {message: 'Internal Server Error'}},
    });

    await expect(
      getMajorCharDasha(DASHA_PAYLOAD),
    ).rejects.toThrow('Astrology API request failed (500)');
  });
});
