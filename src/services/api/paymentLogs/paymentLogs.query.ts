export const GET_SERVICES_BANK_PAYMENT_LOGS = `
query GetServicesBankPaymentLogs(
  $page: Int
  $limit: Int
  $serviceType: String
  $startDate: String
  $endDate: String
) {
  getServicesBankPaymentLogs(
    page: $page
    limit: $limit
    serviceType: $serviceType
    startDate: $startDate
    endDate: $endDate
  ) {
    success
    message
    data {
      id
      userId
      serviceType
      serviceId
      bookingId
      invoiceNo
      taxableAmount
      totalTax
      createdAt
      amount
      serviceName
    }
    pagination {
      totalRecords
      totalPages
      currentPage
      limit
    }
  }
}
`;

export const GET_RECHARGE_PAYMENT_LOGS = `
query GetRechargePaymentLogs(
  $page: Int!
  $limit: Int!
  $startDate: String
  $endDate: String
) {
  getRechargePaymentLogs(
    page: $page
    limit: $limit
    startDate: $startDate
    endDate: $endDate
  ) {
    success
    message
    data {
      id
      rechargePackName
      amount
      coins
      status
      invoiceNo
      createdAt
    }
    pagination {
      totalRecords
      totalPages
      currentPage
      limit
    }
  }
}
`;

export const GET_KUDALI_REPORT_PAYMENT_LOGS = `
query GetKudaliReportPaymentLogs(
  $page: Int
  $limit: Int
  $productCode: String
  $status: PaymentOrderStatus
  $startDate: String
  $endDate: String
) {
  getKudaliReportPaymentLogs(
    page: $page
    limit: $limit
    productCode: $productCode
    status: $status
    startDate: $startDate
    endDate: $endDate
  ) {
    success
    message
    data {
      id
      userId
      bookingId
      kundaliProductId
      productName
      productCode
      productImage
      category
      name
      gender
      dob
      tob
      pob
      reportYear
      language
      razorpayOrderId
      razorpayPaymentId
      amount
      totalAmount
      payableAmount
      couponId
      discount
      cashback
      currency
      status
      paymentStatus
      failureReason
      reportStatus
      canDownload
      generatedAt
      downloadCount
      lastDownloadedAt
      paidAt
      createdAt
      updatedAt
    }
    pagination {
      totalRecords
      totalPages
      currentPage
      limit
    }
  }
}
`;
