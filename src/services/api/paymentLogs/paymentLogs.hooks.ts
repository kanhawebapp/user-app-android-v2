import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  getKudaliReportPaymentLogs,
  getRechargePaymentLogs,
  getServicesBankPaymentLogs,
} from './paymentLogs.api';
import type {PaymentLogsCategory, UnifiedPaymentLog} from './paymentLogs.types';
import {
  filterPaymentsByInvoiceNo,
  mergeUniquePayments,
  normalizeKundaliLog,
  normalizeRechargeLog,
  normalizeServiceBankLog,
} from './paymentLogs.utils';

const DEFAULT_LIMIT = 10;

export interface UsePaymentLogsOptions {
  productCode?: string;
  status?: string;
  category?: PaymentLogsCategory;
  startDate?: string | null;
  endDate?: string | null;
  /** Client-side only — does not trigger API refetch. */
  invoiceSearch?: string;
  limit?: number;
}

type Source = UnifiedPaymentLog['rawSource'];
interface Cursor {
  source: Source;
  page: number;
  limit: number;
}

export const usePaymentLogs = (options: UsePaymentLogsOptions = {}) => {
  const category = options.category ?? 'all';
  const startDate = options.startDate ?? null;
  const endDate = options.endDate ?? null;
  const invoiceSearch = options.invoiceSearch ?? '';
  const limit = options.limit ?? DEFAULT_LIMIT;

  const [rawData, setRawData] = useState<UnifiedPaymentLog[]>([]);
  const {productCode, status} = options;
  const [phase, setPhase] = useState<'initial' | 'refresh' | 'more' | null>(
    'initial',
  );
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const generation = useRef(0);
  const busy = useRef(false);
  const next = useRef<Cursor[]>([]);
  const failed = useRef<Cursor[]>([]);

  const first = useMemo(() => {
    const sources: Source[] =
      category === 'all'
        ? ['services_bank', 'recharge', 'kundali']
        : [
            category === 'service' || category === 'puja'
              ? 'services_bank'
              : category,
          ];
    return sources.map(source => ({source, page: 1, limit}));
  }, [category, limit]);

  const fetchPage = useCallback(
    async (cursor: Cursor) => {
      const {source, page, limit: pageSize} = cursor;
      const input = {page, limit: pageSize, startDate, endDate};
      if (source === 'kundali') {
        const res = await getKudaliReportPaymentLogs({
          ...input,
          productCode,
          status,
        });
        return {
          rows: res.data.flatMap(row =>
            row ? [normalizeKundaliLog(row)] : [],
          ),
          pagination: res.pagination,
        };
      }
      if (source === 'recharge') {
        const res = await getRechargePaymentLogs(input);
        if (!res.success)
          throw new Error(res.message || 'Could not load recharge payments.');
        return {
          rows: res.data.map(normalizeRechargeLog),
          pagination: res.pagination,
        };
      }
      const res = await getServicesBankPaymentLogs({
        ...input,
        serviceType:
          category === 'all' ? null : category === 'puja' ? 'PUJA' : 'SERVICE',
      });
      if (!res.success)
        throw new Error(res.message || 'Could not load service payments.');
      return {
        rows: res.data.map(normalizeServiceBankLog),
        pagination: res.pagination,
      };
    },
    [category, startDate, endDate, productCode, status],
  );

  const request = useCallback(
    async (mode: 'initial' | 'refresh' | 'more' | 'retry') => {
      if (busy.current || (mode === 'more' && failed.current.length)) return;
      const cursors =
        mode === 'retry'
          ? failed.current
          : mode === 'more'
          ? next.current
          : first;
      if (!cursors.length) return;
      busy.current = true;
      const version = generation.current;
      setPhase(mode === 'retry' ? 'more' : mode);
      setError(null);
      if (mode === 'initial') {
        setRawData([]);
        setHasMore(false);
      }
      // Allow successful sources to remain visible when another source fails.
      const results = await Promise.all(
        cursors.map(async cursor => {
          try {
            return {cursor, ...(await fetchPage(cursor))};
          } catch (e) {
            return {
              cursor,
              error:
                (e instanceof Error && e.message) || 'Failed to load payments.',
            };
          }
        }),
      );
      if (version !== generation.current) return;

      const pending: Cursor[] = mode === 'retry' ? [...next.current] : [];
      const failures: Cursor[] = [];
      const replace = new Set<Source>();
      const incoming: UnifiedPaymentLog[] = [];
      for (const result of results) {
        const {cursor} = result;
        if (!('pagination' in result)) {
          failures.push(cursor);
          setError(result.error ?? 'Failed to load payments.');
          continue;
        }
        if (cursor.page === 1) replace.add(cursor.source);
        incoming.push(...result.rows);
        const {
          currentPage,
          totalPages,
          totalRecords,
          limit: serverLimit,
        } = result.pagination;
        const size = serverLimit > 0 ? serverLimit : cursor.limit;
        const last = totalPages ?? Math.ceil(totalRecords / size);
        const current = currentPage ?? cursor.page;
        if (current >= cursor.page && current < last) {
          pending.push({source: cursor.source, page: current + 1, limit: size});
        }
      }
      next.current = pending;
      failed.current = failures;
      setRawData(prev =>
        mergeUniquePayments(
          prev.filter(row => !replace.has(row.rawSource)),
          incoming,
        ),
      );
      setHasMore(pending.length > 0);
      setPhase(null);
      busy.current = false;
    },
    [first, fetchPage],
  );

  useEffect(() => {
    busy.current = false;
    next.current = [];
    failed.current = [];
    // Skip effects disposed before dispatch (including Strict Mode replays).
    const version = generation.current;
    void Promise.resolve().then(() => {
      if (version === generation.current) void request('initial');
    });
    return () => {
      generation.current++;
    };
  }, [request]);
  const loadMore = useCallback(() => request('more'), [request]);
  const refresh = useCallback(() => request('refresh'), [request]);
  const retry = useCallback(() => request('retry'), [request]);
  const data = useMemo(
    () => filterPaymentsByInvoiceNo(rawData, invoiceSearch),
    [rawData, invoiceSearch],
  );
  return {
    data,
    loading: phase === 'initial',
    loadingMore: phase === 'more',
    refreshing: phase === 'refresh',
    hasMore,
    error,
    loadMore,
    refresh,
    retry,
  };
};
