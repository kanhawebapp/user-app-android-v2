export type ServicesBankServiceType = 'SERVICE' | 'PUJA';

export type PaymentLogsCategory =
  | 'all'
  | 'service'
  | 'puja'
  | 'recharge'
  | 'kundali';

export interface PaymentLogsPagination {
  totalRecords: number;
  totalPages: number;
  currentPage: number;
  limit: number;
}

export interface ServicesBankPaymentLog {
  id: string;
  userId: string | null;
  serviceType: ServicesBankServiceType | string | null;
  serviceId: string | null;
  bookingId: string | null;
  invoiceNo: string | null;
  taxableAmount: number | null;
  totalTax: number | null;
  createdAt: string | number;
  amount: number | null;
  serviceName: string | null;
}

export interface RechargePaymentLog {
  id: string;
  rechargePackName: string | null;
  amount: number | null;
  coins: number | null;
  status: string | null;
  invoiceNo: string | null;
  createdAt: string | number;
}

export interface GetServicesBankPaymentLogsPayload {
  success: boolean;
  message?: string | null;
  data: ServicesBankPaymentLog[];
  pagination: PaymentLogsPagination;
}

export interface GetRechargePaymentLogsPayload {
  success: boolean;
  message?: string | null;
  data: RechargePaymentLog[];
  pagination: PaymentLogsPagination;
}

export interface GetServicesBankPaymentLogsResponse {
  getServicesBankPaymentLogs: GetServicesBankPaymentLogsPayload;
}

export interface GetRechargePaymentLogsResponse {
  getRechargePaymentLogs: GetRechargePaymentLogsPayload;
}

export interface ServicesBankPaymentLogsInput {
  page?: number;
  limit?: number;
  serviceType?: ServicesBankServiceType | null;
  startDate?: string | null;
  endDate?: string | null;
}

export interface RechargePaymentLogsInput {
  page: number;
  limit: number;
  startDate?: string | null;
  endDate?: string | null;
}

/** Normalized row used by the Payment Logs UI for all categories. */
export type UnifiedPaymentKind = 'SERVICE' | 'PUJA' | 'RECHARGE' | 'KUNDALI';

export interface UnifiedPaymentLog {
  id: string;
  kind: UnifiedPaymentKind;
  invoiceNo: string | null;
  serviceType: string | null;
  serviceName: string | null;
  bookingId: string | null;
  taxableAmount: number | null;
  totalTax: number | null;
  amount: number | null;
  rechargePackName: string | null;
  coins: number | null;
  status: string | null;
  createdAt: string | number;
  report?: KundaliReportPaymentLog;
  rawSource: 'services_bank' | 'recharge' | 'kundali';
}

export interface PaymentLogsFilters {
  category: PaymentLogsCategory;
  startDate: string | null;
  endDate: string | null;
  invoiceSearch: string;
  page: number;
  limit: number;
}

export interface KundaliPaymentLogsInput extends RechargePaymentLogsInput {
  productCode?: string;
  status?: string;
}

export interface KundaliReportPaymentLog {
  id: string | null;
  userId: string | null;
  bookingId: string | null;
  kundaliProductId: string | null;
  productName: string | null;
  productCode: string | null;
  productImage: string | null;
  category: string | null;
  name: string | null;
  gender: string | null;
  dob: string | number | null;
  tob: string | null;
  pob: string | null;
  reportYear: string | number | null;
  language: string | null;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  amount: number | null;
  totalAmount: number | null;
  payableAmount: number | null;
  couponId: string | null;
  discount: number | null;
  cashback: number | null;
  currency: string | null;
  status: string | null;
  paymentStatus: string | null;
  failureReason: string | null;
  reportStatus: string | null;
  canDownload: boolean | null;
  generatedAt: string | number | null;
  downloadCount: number | null;
  lastDownloadedAt: string | number | null;
  paidAt: string | number | null;
  createdAt: string | number | null;
  updatedAt: string | number | null;
}

export interface GetKudaliReportPaymentLogsResponse {
  getKudaliReportPaymentLogs: {
    success: boolean;
    message: string | null;
    data: (KundaliReportPaymentLog | null)[] | null;
    pagination: PaymentLogsPagination | null;
  } | null;
}
