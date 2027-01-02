import {graphqlRequest} from '../../services/api/graphql.client';
import type {prepareReport, ReportLanguage} from './reportForm';

type Report = NonNullable<ReturnType<typeof prepareReport>['payload']>;
const pad = (n: number) => String(n).padStart(2, '0');

export function bookingInput(report: Report, language: ReportLanguage) {
  const b = report.birthDetails;
  const minutes = Math.round(Math.abs(b.timezone) * 60);
  return {
    kundaliProductId: String(report.productId),
    name: b.name,
    gender: b.gender,
    dob: `${b.year}-${pad(b.month)}-${pad(b.day)}`,
    tob: `${pad(b.hour)}:${pad(b.minute)}`,
    pob: b.address,
    latitude: b.lat,
    longitude: b.lon,
    timezone: `${b.timezone < 0 ? '-' : '+'}${pad(
      Math.floor(minutes / 60),
    )}:${pad(minutes % 60)}`,
    language,
    reportYear: report.reportYear ?? null,
  };
}

export interface KundaliBooking {
  id: string;
  productName: string;
  amount: number | string;
  paymentStatus: string;
}

export async function createKundaliBooking(
  input: ReturnType<typeof bookingInput>,
) {
  const data = await graphqlRequest<{
    createKundaliBooking?: KundaliBooking | null;
  }>(
    'CreateKundaliBooking',
    `mutation CreateKundaliBooking($input: CreateKundaliBookingInput!) {
      createKundaliBooking(input: $input) {
        id userId kundaliProductId name gender dob tob pob latitude longitude
        timezone language productName productCode reportYear amount paymentStatus
        reportStatus canDownload createdAt updatedAt
      }
    }`,
    {input},
  );
  const booking = data?.createKundaliBooking;
  if (
    !booking?.id?.trim() ||
    !booking.productName?.trim() ||
    booking.paymentStatus !== 'PENDING' ||
    !Number.isFinite(Number(booking.amount)) ||
    Number(booking.amount) <= 0
  ) {
    throw new Error('No payable booking returned.');
  }
  // Keep birth details out of navigation state.
  const {id, productName, amount, paymentStatus} = booking;
  return {id, productName, amount, paymentStatus};
}

interface DownloadOrder {
  success: boolean;
  message?: string;
  orderId: string;
  paymentOrderId: string;
  razorpayKeyId: string;
  bookingId: string;
  currency: string;
  amount: number;
  productName: string;
}

export async function createDownloadReportOrder(
  bookingId: string,
  couponCode: string,
) {
  if (!bookingId?.trim()) throw new Error('Missing report booking.');
  const data = await graphqlRequest<{
    createDownloadReportOrder?: DownloadOrder;
  }>(
    'CreateDownloadReportOrder',
    `mutation CreateDownloadReportOrder($input: CreateDownloadReportOrderInput!) {
      createDownloadReportOrder(input: $input) {
        success message orderId paymentOrderId currency bookingId kundaliProductId
        productName productCode reportYear couponId couponCode totalAmount discount
        cashback discountedPrice gstRate gstAmount payableAmount amount razorpayKeyId
      }
    }`,
    {input: {bookingId, couponCode}},
  );
  const order = data?.createDownloadReportOrder;
  if (order?.success !== true) {
    throw new Error(
      order?.message || 'Could not create payment order. Try again.',
    );
  }
  if (
    !order.orderId?.trim() ||
    !order.razorpayKeyId?.trim() ||
    order.bookingId !== bookingId ||
    !order.productName?.trim() ||
    !order.currency?.trim() ||
    !Number.isSafeInteger(order.amount) ||
    order.amount <= 0
  ) {
    throw new Error(
      'Order details or price changed. Please review your coupon and total.',
    );
  }
  return order;
}

interface ReportResponse {
  success: boolean;
  message?: string;
  bookingId: string;
  productName: string;
  paymentStatus: string;
  reportStatus: string;
  pdfUrl?: string;
}

export async function downloadKundaliReport(bookingId: string) {
  const data = await graphqlRequest<{downloadKundaliReport?: ReportResponse}>(
    'DownloadKundaliReport',
    `mutation DownloadKundaliReport($bookingId: ID!) {
      downloadKundaliReport(bookingId: $bookingId) {
        success message bookingId productName productCode reportYear paymentStatus
        reportStatus pdfUrl downloadCount generatedAt
      }
    }`,
    {bookingId},
  );
  const report = data?.downloadKundaliReport;
  if (report?.bookingId !== bookingId || report.paymentStatus !== 'SUCCESS') {
    throw new Error(
      (report?.success === false && report.message) ||
        'Report payment status unavailable. Retry later.',
    );
  }
  if (['PENDING', 'PROCESSING', 'GENERATING'].includes(report.reportStatus)) {
    throw new Error(
      'Your report is being prepared. Retry later without paying again.',
    );
  }
  if (
    report.success !== true ||
    report.reportStatus !== 'READY' ||
    !report.pdfUrl ||
    !/^https:\/\/[^/\s]+\/\S+$/i.test(report.pdfUrl)
  ) {
    throw new Error(
      (report.success === false && report.message) ||
        'Report unavailable. Retry without paying again.',
    );
  }
  return {url: report.pdfUrl, name: report.productName};
}
