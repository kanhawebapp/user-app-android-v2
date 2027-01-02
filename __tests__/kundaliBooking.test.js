import React from 'react';
import {act, create} from 'react-test-renderer';
import Razorpay from 'react-native-razorpay';
import {graphqlRequest} from '../src/services/api/graphql.client';
import {
  bookingInput,
  createKundaliBooking,
  createDownloadReportOrder,
} from '../src/features/astro-insights/kundaliBooking';
import PaymentScreenKundali from '../src/features/astro-insights/PaymentScreenKundali';

const mockBooking = {
  id: 'booking-id',
  productName: 'Annual Report',
  amount: '299',
  paymentStatus: 'PENDING',
};
const mockError = jest.fn();
const mockSuccess = jest.fn();
const mockPop = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useRoute: () => ({params: {booking: mockBooking}}),
  useNavigation: () => ({isFocused: () => true, pop: mockPop}),
}));
jest.mock('../src/services/api/graphql.client', () => ({
  graphqlRequest: jest.fn(),
}));
jest.mock('../src/services/api/astrologyApi/astrology.api', () => ({}));
jest.mock('react-native-razorpay', () => ({open: jest.fn()}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({bottom: 0}),
}));
jest.mock('../src/theme', () => ({
  useTheme: () => ({colors: new Proxy({}, {get: () => ({})})}),
}));
jest.mock('../src/components', () => ({GoBack: 'GoBack', Icon: 'Icon'}));
jest.mock('../src/components/Text', () => ({Text: 'Text'}));
jest.mock('../src/components/Button', () => ({Button: 'Button'}));
jest.mock('../src/components/Card', () => ({Card: 'Card'}));
jest.mock('../src/screens/main/wallet/PaymentScreen/components', () => ({
  CouponModal: 'CouponModal',
}));
jest.mock('../src/context/ToastContext', () => ({
  useToast: () => ({showError: mockError, showSuccess: mockSuccess}),
}));
jest.mock('../src/stores/auth.store', () => ({useAuthStore: () => ({})}));
jest.mock('../src/constants/api.constants', () => ({RAZORPAY_KEY: {}}));
jest.mock('../src/services/api/profile/profile.hooks', () => ({
  useProfile: () => ({}),
}));
jest.mock('../src/services/api/recharge/recharge.order.hooks', () => ({
  useRechargeOrder: () => ({}),
}));
jest.mock('../src/services/api/recharge/razorpay.service', () => ({}));
jest.mock('../src/services/analytics/AnalyticsService', () => ({}));
jest.mock('../src/services/meta/MetaAppEvents', () => ({}));
jest.mock('../src/services/api/recharge/recharge.types', () => ({}));
jest.mock(
  '../src/services/api/healingServices/getServices/services.types',
  () => ({}),
);
jest.mock(
  '../src/services/api/healingServices/healingOrder/useHealingOrder',
  () => ({useCreateHealingOrder: () => ({})}),
);
jest.mock('../src/services/location/location.service', () => ({}));
jest.mock(
  '../src/services/api/pujaServices/pujaOrder/useCreatePujaOrder',
  () => ({useCreatePujaOrder: () => ({})}),
);
jest.mock('../src/services/api/coupon/useVerifyRechargeCoupon', () => ({
  useVerifyRechargeCoupon: () => ({}),
}));

const order = {
  success: true,
  productName: 'Annual Report',
  razorpayKeyId: 'dynamic-key',
  orderId: 'order',
  paymentOrderId: 'internal-order',
  bookingId: 'booking-id',
  amount: 34102,
  currency: 'INR',
};
test('serializes local birth values and keeps only checkout fields', async () => {
  const input = bookingInput(
    {
      productId: 'product',
      birthDetails: {
        name: 'Test',
        gender: 'female',
        year: 2001,
        month: 2,
        day: 3,
        hour: 4,
        minute: 5,
        address: 'City',
        lat: 10,
        lon: 20,
        timezone: -3.5,
      },
    },
    'hi',
  );
  expect(input).toEqual({
    kundaliProductId: 'product',
    name: 'Test',
    gender: 'female',
    dob: '2001-02-03',
    tob: '04:05',
    pob: 'City',
    latitude: 10,
    longitude: 20,
    timezone: '-03:30',
    language: 'hi',
    reportYear: null,
  });
  graphqlRequest.mockResolvedValueOnce({
    createKundaliBooking: {...mockBooking, name: 'Test'},
  });
  await expect(createKundaliBooking(input)).resolves.toEqual(mockBooking);
  expect(graphqlRequest).toHaveBeenCalledWith(
    'CreateKundaliBooking',
    expect.stringContaining('createKundaliBooking(input: $input)'),
    {input},
  );
  graphqlRequest.mockResolvedValueOnce({createKundaliBooking: null});
  await expect(createKundaliBooking(input)).rejects.toThrow();
  graphqlRequest.mockRejectedValueOnce(new Error('Offline'));
  await expect(createKundaliBooking(input)).rejects.toThrow('Offline');
});
import {Platform} from 'react-native';
import Share from 'react-native-share';
jest.mock('react-native-share', () => ({open: jest.fn()}));
import BlobUtil from 'react-native-blob-util';
import {downloadKundaliReport} from '../src/features/astro-insights/kundaliBooking';
jest.mock('react-native-blob-util', () => ({
  config: jest.fn(),
  fs: {
    dirs: {CacheDir: '/cache'},
    stat: async () => ({size: 123}),
    slice: jest.fn(),
    readFile: async () => '%PDF-',
    unlink: async () => {},
  },
  MediaCollection: {
    copyToMediaStore: jest.fn().mockResolvedValue('content://download'),
  },
  ios: {openDocument: jest.fn()},
  android: {actionViewIntent: jest.fn()},
}));

test.each([
  [{success: false, message: 'Invalid coupon'}, 'Invalid coupon'],
  [{success: false, message: 'Invalid booking'}, 'Invalid booking'],
  [{...order, orderId: ''}, 'Order details'],
  [{...order, razorpayKeyId: ''}, 'Order details'],
  [{...order, amount: -1}, 'Order details'],
  [{...order, bookingId: 'other'}, 'Order details'],
])('rejects invalid order %#', async (response, message) => {
  graphqlRequest.mockResolvedValueOnce({createDownloadReportOrder: response});
  await expect(createDownloadReportOrder('booking-id', '')).rejects.toThrow(
    message,
  );
  expect(Razorpay.open).not.toHaveBeenCalled();
});
test('rejects missing booking locally', async () => {
  await expect(createDownloadReportOrder('', '')).rejects.toThrow('Missing');
});

const report = {
  success: true,
  bookingId: 'booking-id',
  productName: 'Annual Report',
  paymentStatus: 'SUCCESS',
  reportStatus: 'READY',
  pdfUrl: 'https://example.org/report.pdf',
};
test.each([
  {success: false},
  {paymentStatus: 'PENDING'},
  {reportStatus: 'GENERATING'},
  {pdfUrl: ''},
  {bookingId: 'other'},
])('rejects unavailable report %#', async change => {
  graphqlRequest.mockResolvedValueOnce({
    downloadKundaliReport: {...report, ...change},
  });
  await expect(downloadKundaliReport('booking-id')).rejects.toThrow();
});

test('checkout, paid retries and saving to Files', async () => {
  let screen;
  await act(async () => {
    screen = create(<PaymentScreenKundali />);
  });
  const root = screen.root;
  const pay = () => root.findByType('Button').props;
  expect(root.findByType('GoBack').props.title).toBe(
    'Kundali PDF Report Payment',
  );
  expect(root.findAllByType('Text').map(t => t.props.children)).toEqual(
    expect.arrayContaining(['Annual Report', '₹299.00', '₹53.82', '₹352.82']),
  );
  graphqlRequest.mockClear().mockRejectedValueOnce(new Error('Offline'));
  await act(async () => {
    await Promise.all([pay().onPress(), pay().onPress()]);
  });
  expect(graphqlRequest).toHaveBeenCalledTimes(1);
  expect(graphqlRequest).toHaveBeenCalledWith(
    'CreateDownloadReportOrder',
    expect.any(String),
    {input: {bookingId: 'booking-id', couponCode: ''}},
  );
  expect(Razorpay.open).not.toHaveBeenCalled();
  const coupon = {
    code: 'SAVE',
    startDate: '2020-01-01',
    endDate: '2099-01-01',
    applicable: 'kundali-report',
    flatAmount: 10,
    status: true,
    visibility: 'VISIBLE',
  };
  graphqlRequest.mockResolvedValueOnce({
    getCoupons: [
      coupon,
      {...coupon, applicable: 'kundali'},
      {...coupon, status: false},
      {...coupon, visibility: 'HIDDEN'},
    ],
  });
  await act(async () =>
    root.findByType('CouponModal').props.onApplyManualCode('SAVE'),
  );
  expect(graphqlRequest).toHaveBeenLastCalledWith(
    'GetCoupons',
    expect.any(String),
    {},
  );
  expect(root.findByType('CouponModal').props.coupons).toEqual([coupon]);
  expect(pay().title).toBe('Pay ₹341.02');
  const orderResponse = {createDownloadReportOrder: order};
  for (const code of [0, 2]) {
    graphqlRequest.mockResolvedValueOnce(orderResponse);
    Razorpay.open.mockRejectedValueOnce({code});
    await act(async () => pay().onPress());
    expect(graphqlRequest).toHaveBeenLastCalledWith(
      'CreateDownloadReportOrder',
      expect.any(String),
      {input: {bookingId: 'booking-id', couponCode: 'SAVE'}},
    );
    expect(mockError).toHaveBeenLastCalledWith(
      expect.stringContaining(code === 0 ? 'cancelled' : 'failed'),
    );
  }
  expect(Razorpay.open).toHaveBeenCalledWith(
    expect.objectContaining({
      key: 'dynamic-key',
      amount: 34102,
      order_id: 'order',
      description: 'Annual Report',
      currency: 'INR',
    }),
  );
  Razorpay.open.mockResolvedValueOnce({
    razorpay_order_id: 'order',
    razorpay_payment_id: 'payment',
    razorpay_signature: 'signature',
  });
  graphqlRequest
    .mockResolvedValueOnce(orderResponse)
    .mockRejectedValueOnce(new Error('Generation failed'));
  await act(async () => pay().onPress());
  expect(pay().title).toBe('Retry report');
  expect(graphqlRequest).toHaveBeenLastCalledWith(
    'DownloadKundaliReport',
    expect.any(String),
    {bookingId: 'booking-id'},
  );
  const fetch = jest.fn(() => ({
    progress: jest.fn().mockResolvedValueOnce({info: () => ({status: 200})}),
  }));
  BlobUtil.config
    .mockReturnValueOnce({
      fetch: () => ({
        progress: async () => {
          throw new Error('Denied');
        },
      }),
    })
    .mockReturnValue({fetch});
  graphqlRequest.mockResolvedValueOnce({downloadKundaliReport: report});
  const requestsBeforeRetry = graphqlRequest.mock.calls.length;
  await act(async () => {
    await Promise.all([pay().onPress(), pay().onPress()]);
  });
  expect(graphqlRequest).toHaveBeenCalledTimes(requestsBeforeRetry + 1);
  expect(pay().title).toBe('Retry download');
  expect(mockPop).not.toHaveBeenCalled();
  const count = graphqlRequest.mock.calls.length;
  await act(async () => pay().onPress());
  expect(fetch).toHaveBeenCalledWith('GET', report.pdfUrl);
  await act(async () => pay().onPress());
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(mockPop).toHaveBeenCalledTimes(1);
  expect(mockPop).toHaveBeenCalledWith(2);
  expect(Share.open).toHaveBeenCalledWith({
    url: 'file:///cache/Annual_Report_booking-id.pdf',
    saveToFiles: true,
  });
  expect(BlobUtil.ios.openDocument).not.toHaveBeenCalled();
  expect(graphqlRequest).toHaveBeenCalledTimes(count);
  expect(Razorpay.open).toHaveBeenCalledTimes(3);
  act(() => screen.unmount());
});

test('one checkout saves directly to Android Downloads', async () => {
  jest.clearAllMocks();
  const bookingId = 'paid-booking';
  const os = Platform.OS;
  Platform.OS = 'android';
  const originalBookingId = mockBooking.id;
  mockBooking.id = bookingId;
  let screen;
  try {
    graphqlRequest
      .mockResolvedValueOnce({
        createDownloadReportOrder: {...order, bookingId, amount: 35282},
      })
      .mockResolvedValueOnce({downloadKundaliReport: {...report, bookingId}});
    Razorpay.open.mockResolvedValueOnce({
      razorpay_order_id: order.orderId,
      razorpay_payment_id: 'paid',
      razorpay_signature: 'signature',
    });
    const fetch = jest.fn(() => ({
      progress: async () => ({info: () => ({status: 200})}),
    }));
    BlobUtil.config.mockReturnValue({fetch});
    await act(async () => {
      screen = create(<PaymentScreenKundali />);
    });
    const press = screen.root.findByType('Button').props.onPress;
    await act(async () => {
      await Promise.all([press(), press()]);
    });
    expect(graphqlRequest.mock.calls.map(([operation]) => operation)).toEqual([
      'CreateDownloadReportOrder',
      'DownloadKundaliReport',
    ]);
    expect(graphqlRequest).toHaveBeenLastCalledWith(
      'DownloadKundaliReport',
      expect.any(String),
      {bookingId},
    );
    expect(Razorpay.open).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('GET', report.pdfUrl);
    expect(BlobUtil.MediaCollection.copyToMediaStore).toHaveBeenCalledWith(
      {
        name: 'Annual_Report_paid-booking.pdf',
        parentFolder: '',
        mimeType: 'application/pdf',
      },
      'Download',
      '/cache/Annual_Report_paid-booking.pdf',
    );
    expect(mockPop).toHaveBeenCalledTimes(1);
    expect(mockPop).toHaveBeenCalledWith(2);
    expect(BlobUtil.android.actionViewIntent).not.toHaveBeenCalled();
    expect(mockSuccess).toHaveBeenCalledWith('Report downloaded successfully.');
  } finally {
    act(() => screen?.unmount());
    Platform.OS = os;
    mockBooking.id = originalBookingId;
  }
});

test('paid matchmaking retries generation with the same partners and order', async () => {
  jest.clearAllMocks();
  const bookingId = 'match-retry';
  const payload = {m_first_name: 'Arun', f_first_name: 'Mira'};
  const original = mockBooking.id;
  Object.assign(mockBooking, {
    id: bookingId,
    productCode: 'MATCHMAKING',
    payload,
  });
  let screen;
  try {
    graphqlRequest
      .mockResolvedValueOnce({createDownloadReportOrder: {...order, bookingId}})
      .mockResolvedValueOnce({
        downloadMatchmakingReport: {
          ...report,
          bookingId,
          reportStatus: 'GENERATING',
        },
      })
      .mockResolvedValueOnce({
        downloadMatchmakingReport: {...report, bookingId},
      });
    Razorpay.open.mockResolvedValueOnce({});
    const fetch = jest
      .fn()
      .mockReturnValueOnce({
        progress: async () => ({info: () => ({status: 500})}),
      })
      .mockReturnValue({progress: async () => ({info: () => ({status: 200})})});
    BlobUtil.config.mockReturnValue({fetch});
    await act(async () => {
      screen = create(<PaymentScreenKundali />);
    });
    const button = () => screen.root.findByType('Button').props;
    await act(async () => button().onPress());
    expect(button().title).toBe('Retry report');
    expect(mockPop).not.toHaveBeenCalled();
    await act(async () => button().onPress());
    expect(button().title).toBe('Retry download');
    expect(mockPop).not.toHaveBeenCalled();
    const retry = button().onPress;
    await act(async () => {
      await Promise.all([retry(), retry()]);
      await retry();
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(mockPop).toHaveBeenCalledTimes(1);
    expect(mockPop).toHaveBeenCalledWith(2);
    expect(Razorpay.open).toHaveBeenCalledTimes(1);
    expect(graphqlRequest.mock.calls).toEqual([
      [
        'CreateDownloadReportOrder',
        expect.any(String),
        {input: {bookingId, couponCode: ''}},
      ],
      ...Array(2).fill([
        'DownloadMatchmakingReport',
        expect.stringContaining('MatchmakingReportInput!'),
        {bookingId, payload},
      ]),
    ]);
  } finally {
    act(() => screen?.unmount());
    mockBooking.id = original;
    delete mockBooking.productCode;
    delete mockBooking.payload;
  }
});
