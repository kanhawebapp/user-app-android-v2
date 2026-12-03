export type PaymentStatus =
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED';

export type BookingStatus =
  | 'PENDING'
  | 'ASSIGNED'
  | 'COMPLETED'
  | 'CANCELLED';

export interface CreateServiceBookingInput {
  serviceId: string;
  userId: string;
  name: string;
  dob: string;
  pob: string;
  phone: string;
  gender: string;
  concern: string;
  email?: string;
  tob?: string;
}

export interface ServiceBooking {
  id: string;
  amount: number | null;
  paymentStatus: PaymentStatus;
  bookingStatus: BookingStatus;
  __typename?: string;
}

export interface CreateServiceBookingResponse {
  createServiceBooking: ServiceBooking;
}
