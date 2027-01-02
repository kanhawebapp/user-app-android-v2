export interface PaymentInvoice {
  id: string;
  invoiceNo: string | null;
  transactionId: string | null;
  razorpayOrderId: string | null;
  paymentOrderId: string | null;
  razorpayPaymentId: string | null;
  amount: number | null;
  discount: number | null;
  taxableAmount: number | null;
  sgst: number | null;
  cgst: number | null;
  igst: number | null;
  sgstRate: number | null;
  cgstRate: number | null;
  igstRate: number | null;
  gstRate: number | null;
  totalTax: number | null;
  totalAmount: number | null;
  amountReceived: number | null;
  amountInWords: string | null;
  userName: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  country: string | null;
  placeOfSupply: string | null;
  supplierGSTIN: string | null;
  supplierAddress: string | null;
  website: string | null;
  email: string | null;
  recipientGSTIN: string | null;
  transactionHistoryUrl: string | null;
  hsnSac: string | null;
  reverseCharge: boolean | null;
  panNumber: string | null;
  createdAt: string | null;
  /**
   * Optional line-item description for the PDF table.
   * Wallet recharge invoices omit this and keep the default AT-Money label.
   * Service / Puja / Recharge payment-log invoices supply a mapped name.
   */
  itemDescription?: string | null;
  /**
   * Source of the invoice, used by the PDF renderer to pick the correct
   * Payment ID field and description logic.
   */
  invoiceType?: 'WALLET' | 'SERVICE' | 'KUNDALI' | 'RECHARGE' | null;
}

export interface GetPaymentInvoiceResponse {
  getPaymentInvoice: PaymentInvoice;
}
