import React from 'react';
import {act, create, ReactTestRenderer} from 'react-test-renderer';
import {jest, it, expect, afterEach} from '@jest/globals';
import {graphqlRequest} from '../src/services/api/graphql.client';
import {
  usePaymentLogs,
  UsePaymentLogsOptions,
} from '../src/services/api/paymentLogs/paymentLogs.hooks';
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
  act(() => tree.unmount());
  api.mockReset();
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
  for (const value of [
    'Annual report',
    'Anita',
    '12.25',
    'SUCCESS',
    'PAID',
    'PENDING',
    '1:05 PM',
  ])
    expect(output).toContain(value);
  expect(output).not.toContain('download');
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
  expect(JSON.stringify(tree.toJSON())).toContain('available for download');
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
