import React from 'react';
import {act, create, ReactTestRenderer} from 'react-test-renderer';
import {jest, it, expect, afterEach} from '@jest/globals';
import {
  getPaymentLogInvoice,
  resolvePaymentLogInvoiceTransactionId,
} from '../src/services/api/paymentLogs';
import {graphqlRequest} from '../src/services/api/graphql.client';
import {
  usePaymentLogs,
  UsePaymentLogsOptions,
} from '../src/services/api/paymentLogs/paymentLogs.hooks';
import {CATEGORY_TABS} from '../src/screens/main/PaymentLogsScreen/components/CategoryTabs';
import {PaymentLogCard} from '../src/screens/main/PaymentLogsScreen/components/PaymentLogCard';

jest.mock('../src/services/api/graphql.client', () => ({
  graphqlRequest: jest.fn(),
}));
jest.mock('../src/components/Text', () => ({Text: 'Text'}));
jest.mock('../src/components/Icon', () => ({Icon: 'Icon'}));
jest.mock('../src/theme', () => ({
  useTheme: () => ({colors: new Proxy({}, {get: () => ({main: '#123456'})})}),
}));

const api = jest.mocked(graphqlRequest);
const operation = 'GetKudaliReportPaymentLogs';
const row = {
  id: 'a',
  productName: 'Annual report',
  name: 'Anita',
  currency: 'USD',
  bookingId: 'booking-42',
  generatedAt: '2026-05-10T12:00:00Z',
  payableAmount: 10.25,
  amount: 12.25,
  paymentStatus: 'SUCCESS',
  status: 'PAID',
  reportStatus: 'PENDING',
  canDownload: false,
  tob: '13:05:00',
};
const result = (page = 1, data: object[] = [row]) => ({
  getKudaliReportPaymentLogs: {
    success: true,
    data,
    pagination: {currentPage: page, totalPages: 2, totalRecords: 3, limit: 2},
  },
});
let logs: ReturnType<typeof usePaymentLogs>;
let tree: ReactTestRenderer;
function List(props: UsePaymentLogsOptions) {
  logs = usePaymentLogs(props);
  return (
    <>
      {logs.data.map((item, index) => (
        <PaymentLogCard
          key={item.id}
          item={item}
          serialNumber={index + 1}
          onDownloadInvoice={() => {}}
        />
      ))}
    </>
  );
}
afterEach(() => {
  if (tree) act(() => tree.unmount());
  api.mockReset();
});

it('keeps Kundali, Service, Puja and Recharge tabs', () => {
  expect(CATEGORY_TABS.map(tab => tab.key)).toEqual([
    'kundali',
    'service',
    'puja',
    'recharge',
  ]);
});

it('loads reports in All, keeps statuses independent and paginates each source once', async () => {
  const empty = {success: true, data: []};
  api
    .mockResolvedValueOnce({getServicesBankPaymentLogs: empty})
    .mockResolvedValueOnce({getRechargePaymentLogs: empty})
    .mockResolvedValueOnce(result());
  await act(async () => {
    tree = create(<List />);
  });
  expect(api).toHaveBeenCalledWith(
    operation,
    expect.stringContaining('status: $status'),
    {page: 1, limit: 10},
  );
  const output = JSON.stringify(tree.toJSON());
  expect(output).toContain('Download payment invoice');
  for (const value of [
    'Annual report',
    'Anita',
    '12.25',
    'SUCCESS',
    'Customer',
    'Product',
    'Booking ID',
    'booking-42',
    'Amount',
    'Total Paid',
    '10.25',
    'Payment Status',
    'Generated At',
    '2026',
    'Invoice',
  ])
    expect(output).toContain(value);
  for (const hidden of [
    'PAID',
    'PENDING',
    '1:05 PM',
    'Order status',
    'Report status',
  ])
    expect(output).not.toContain(hidden);
  let finish!: () => void;
  api.mockReturnValueOnce(
    new Promise(resolve => {
      finish = () =>
        resolve(
          result(2, [
            row,
            {...row, id: 'b', reportStatus: 'READY', canDownload: true},
          ]),
        );
    }),
  );
  act(() => {
    void logs.loadMore();
    void logs.loadMore();
  });
  expect(logs.loadingMore).toBe(true);
  expect(api).toHaveBeenCalledTimes(4);
  expect(api).toHaveBeenLastCalledWith(operation, expect.any(String), {
    page: 2,
    limit: 2,
  });
  await act(async () => {
    finish();
  });
  expect(logs.data).toHaveLength(2);
  expect(logs.hasMore).toBe(false);
  expect(JSON.stringify(tree.toJSON())).toContain('Download payment invoice');
});

it('ignores stale pages, resets filters to page one, refreshes and retries failures', async () => {
  let finish!: () => void;
  api.mockReturnValueOnce(
    new Promise(resolve => {
      finish = () => resolve(result(1, [{id: 'stale'}]));
    }),
  );
  await act(async () => {
    tree = create(<List category="kundali" />);
  });
  expect(logs.loading).toBe(true);
  api.mockResolvedValueOnce(result());
  const filters = {
    productCode: 'YEAR',
    status: 'PAID',
    startDate: '2026-01-01',
    endDate: '2026-02-01',
  };
  await act(async () => {
    tree.update(<List category="kundali" {...filters} />);
  });
  expect(api).toHaveBeenLastCalledWith(operation, expect.any(String), {
    page: 1,
    limit: 10,
    ...filters,
  });
  await act(async () => {
    finish();
  });
  expect(logs.data[0].id).toBe('a');
  api.mockResolvedValueOnce({
    getKudaliReportPaymentLogs: {success: false, message: 'Try again'},
  });
  let refresh!: Promise<void>;
  act(() => {
    refresh = logs.refresh();
  });
  expect(logs.refreshing).toBe(true);
  expect(logs.loading).toBe(false);
  expect(logs.data).toHaveLength(1);
  await act(async () => {
    await refresh;
  });
  expect(logs.error).toBe('Try again');
  api.mockResolvedValueOnce(result(1, []));
  await act(async () => {
    await logs.retry();
  });
  expect(logs.error).toBeNull();
  expect(logs.data).toEqual([]);
});

it('keeps existing payments visible and retries only the failed source', async () => {
  api
    .mockResolvedValueOnce({
      getServicesBankPaymentLogs: {
        success: true,
        data: [{id: 'a', serviceType: 'PUJA'}],
      },
    })
    .mockResolvedValueOnce({
      getRechargePaymentLogs: {success: true, data: [{id: 'b'}]},
    })
    .mockRejectedValueOnce(new Error('Offline'));
  await act(async () => {
    tree = create(<List />);
  });
  expect(logs.error).toBe('Offline');
  expect(logs.data.map(item => item.kind)).toEqual(['PUJA', 'RECHARGE']);
  api.mockResolvedValueOnce(
    result(1, [
      {...row, amount: null, createdAt: null, paidAt: null, tob: null},
    ]),
  );
  await act(async () => {
    await logs.retry();
  });
  expect(api).toHaveBeenCalledTimes(4);
  expect(api).toHaveBeenLastCalledWith(operation, expect.any(String), {
    page: 1,
    limit: 10,
  });
  expect(logs.data).toHaveLength(3);
  // React Native rejects even a single space directly inside a View.
  const views = tree.root.findAll(node => String(node.type) === 'View');
  expect(views.length).toBeGreaterThan(0);
  for (const view of views) {
    expect(view.children.filter(child => typeof child === 'string')).toEqual(
      [],
    );
  }
  expect(logs.error).toBeNull();
});

it('requests the Kundali invoice with the original payment ID regardless of report availability', async () => {
  const paymentId = '0c2d993e-ae63-48b2-bb2f-f80ac29d8d1e';
  const bookingId = 'cmyeah0x80007k336zicofn51';
  api.mockResolvedValueOnce(
    result(1, [
      {
        ...row,
        id: paymentId,
        bookingId,
        userId: '24951f18-9995-49cc-962b-80a5cc313d4b',
        razorpayOrderId: 'order_1',
        razorpayPaymentId: 'pay_1',
      },
      {...row, id: null, razorpayOrderId: 'order-42', canDownload: true},
    ]),
  );
  await act(async () => {
    tree = create(<List category="kundali" />);
  });
  const [payment, missing] = logs.data;
  expect(resolvePaymentLogInvoiceTransactionId(missing)).toBeNull();
  const id = resolvePaymentLogInvoiceTransactionId(payment);
  expect(id).toBe(paymentId);
  api.mockResolvedValueOnce({
    getKundaliReportInvoice: {
      id: 'invoice-42',
      invoiceNo: 'INV-42',
      transactionId: paymentId,
      productName: 'Annual report',
      totalTax: 15,
      userName: 'Anita',
    },
  });
  const invoice = await getPaymentLogInvoice(payment.kind, id!);
  expect(api).toHaveBeenLastCalledWith(
    'GetKundaliReportInvoice',
    expect.stringContaining(
      'getKundaliReportInvoice(transactionId: $transactionId)',
    ),
    {transactionId: paymentId},
  );
  expect(invoice).toMatchObject({
    invoiceNo: 'INV-42',
    invoiceType: 'KUNDALI',
    itemDescription: 'Annual report',
    totalTax: 15,
    userName: 'Anita',
  });
  api.mockResolvedValueOnce({getKundaliReportInvoice: null});
  await expect(getPaymentLogInvoice(payment.kind, id!)).rejects.toThrow(
    'Invoice not found',
  );

  api.mockResolvedValueOnce({
    getKundaliReportInvoice: {
      ...invoice,
      transactionId: ' ' + paymentId.toUpperCase() + ' ',
    },
  });
  await expect(getPaymentLogInvoice(payment.kind, id!)).resolves.toMatchObject({
    transactionId: paymentId,
  });
  const liveShape = {
    ...invoice,
    id: paymentId,
    transactionId: 'pay_1',
    razorpayPaymentId: 'pay_1',
  };
  api.mockResolvedValueOnce({getKundaliReportInvoice: liveShape});
  await expect(getPaymentLogInvoice(payment.kind, id!)).resolves.toMatchObject({
    id: paymentId,
    transactionId: 'pay_1',
  });
  for (const invalid of [
    {...liveShape, id: bookingId},
    {...liveShape, razorpayPaymentId: 'pay_other'},
  ]) {
    api.mockResolvedValueOnce({getKundaliReportInvoice: invalid});
    await expect(getPaymentLogInvoice(payment.kind, id!)).rejects.toThrow(
      'does not match',
    );
  }
  for (const transactionId of [
    null,
    '',
    bookingId,
    '24951f18-9995-49cc-962b-80a5cc313d4b',
    'order_1',
    'pay_1',
  ]) {
    api.mockResolvedValueOnce({
      getKundaliReportInvoice: {...invoice, id: paymentId, transactionId},
    });
    await expect(getPaymentLogInvoice(payment.kind, id!)).rejects.toThrow();
  }
  for (const kind of ['SERVICE', 'PUJA', 'RECHARGE'] as const) {
    const operationName =
      kind === 'RECHARGE' ? 'GetRechargeInvoice' : 'GetServicesInvoice';
    api.mockResolvedValueOnce({getServicesInvoice: {}, getRechargeInvoice: {}});
    await getPaymentLogInvoice(kind, 'existing');
    expect(api).toHaveBeenLastCalledWith(operationName, expect.any(String), {
      transactionId: 'existing',
    });
  }
});

it('requests each existing payment category independently', async () => {
  const empty = {success: true, data: []};
  api.mockResolvedValue({
    getServicesBankPaymentLogs: empty,
    getRechargePaymentLogs: empty,
  });
  await act(async () => {
    tree = create(<List category="puja" />);
  });
  expect(api).toHaveBeenLastCalledWith(
    'GetServicesBankPaymentLogs',
    expect.any(String),
    expect.objectContaining({serviceType: 'PUJA'}),
  );
  await act(async () => {
    tree.update(<List category="service" />);
  });
  expect(api).toHaveBeenLastCalledWith(
    'GetServicesBankPaymentLogs',
    expect.any(String),
    expect.objectContaining({serviceType: 'SERVICE'}),
  );
  await act(async () => {
    tree.update(<List category="recharge" />);
  });
  expect(api).toHaveBeenLastCalledWith(
    'GetRechargePaymentLogs',
    expect.any(String),
    expect.objectContaining({page: 1, limit: 10}),
  );
  expect(api).toHaveBeenCalledTimes(3);
});
