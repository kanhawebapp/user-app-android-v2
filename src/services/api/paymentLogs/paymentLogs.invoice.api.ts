import {graphqlRequest} from '../graphql.client';
import type {PaymentInvoice} from '../walletTransactions/paymentInvoice.types';
import {
  mapRechargeInvoiceToPaymentInvoice,
  mapServicesInvoiceToPaymentInvoice,
} from './paymentLogs.invoice.mapper';
import {
  GET_KUNDALI_REPORT_INVOICE,
  GET_RECHARGE_INVOICE,
  GET_SERVICES_INVOICE,
} from './paymentLogs.invoice.query';
import type {
  GetKundaliReportInvoiceResponse,
  GetRechargeInvoiceResponse,
  GetServicesInvoiceResponse,
} from './paymentLogs.invoice.types';
import type {UnifiedPaymentKind} from './paymentLogs.types';

/**
 * Payment Logs list rows expose `id` as the record identifier.
 * That same value is passed as GraphQL `transactionId` — matching the
 * wallet GetPaymentInvoice pattern (list item.id → invoice query variable).
 */
export const getServicesInvoice = async (
  transactionId: string,
): Promise<PaymentInvoice> => {
  const response = await graphqlRequest<GetServicesInvoiceResponse>(
    'GetServicesInvoice',
    GET_SERVICES_INVOICE,
    {transactionId},
  );

  const invoice = response.getServicesInvoice;
  if (!invoice) {
    throw new Error('Invoice not found for this service transaction');
  }

  return mapServicesInvoiceToPaymentInvoice(invoice);
};

export const getRechargeInvoice = async (
  transactionId: string,
): Promise<PaymentInvoice> => {
  try {
    const response = await graphqlRequest<GetRechargeInvoiceResponse>(
      'GetRechargeInvoice',
      GET_RECHARGE_INVOICE,
      {transactionId},
    );

    console.log('GET RECHARGE INVOICE RESPONSE:', response);

    const invoice = response.getRechargeInvoice;
    if (!invoice) {
      throw new Error('Invoice not found for this recharge transaction');
    }

    return mapRechargeInvoiceToPaymentInvoice(invoice);
  } catch (error) {
    console.log('GET RECHARGE INVOICE ERROR:', error);
    throw error;
  }
};

// Only UUIDs have case-insensitive hex digits. Other GraphQL IDs are opaque.
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export const getKundaliReportInvoice = async (
  transactionId: string,
): Promise<PaymentInvoice> => {
  const response = await graphqlRequest<GetKundaliReportInvoiceResponse>(
    'GetKundaliReportInvoice',
    GET_KUNDALI_REPORT_INVOICE,
    {transactionId},
  );
  const invoice = response?.getKundaliReportInvoice;
  if (!invoice) {
    throw new Error('Invoice not found for this Kundali payment');
  }
  const returnedId =
    typeof invoice.transactionId === 'string'
      ? invoice.transactionId.trim()
      : '';
  if (!returnedId) {
    throw new Error('Kundali invoice is missing its transaction ID');
  }
  const sameUuid =
    uuidPattern.test(transactionId) &&
    returnedId.toLowerCase() === transactionId.toLowerCase();
  // The Kundali endpoint also returns the payment log ID as id and the
  // Razorpay payment reference as transactionId. Require both links.
  const matchesPaymentRecord =
    invoice.id === transactionId && returnedId === invoice.razorpayPaymentId;
  if (returnedId !== transactionId && !sameUuid && !matchesPaymentRecord) {
    throw new Error('Invoice does not match this Kundali payment');
  }
  const {productName, ...fields} = invoice;
  return {
    ...fields,
    transactionId: matchesPaymentRecord ? returnedId : transactionId,
    paymentOrderId: null,
    itemDescription: productName?.trim() || 'Kundali Report',
    invoiceType: 'KUNDALI',
  };
};

export const getPaymentLogInvoice = async (
  kind: UnifiedPaymentKind,
  transactionId: string,
): Promise<PaymentInvoice> => {
  if (kind === 'KUNDALI') {
    return getKundaliReportInvoice(transactionId);
  }

  if (kind === 'RECHARGE') {
    return getRechargeInvoice(transactionId);
  }

  if (kind === 'SERVICE' || kind === 'PUJA') {
    return getServicesInvoice(transactionId);
  }

  throw new Error(`Unsupported transaction type: ${String(kind)}`);
};
