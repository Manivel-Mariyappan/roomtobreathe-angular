import { BookingStatus, EnquiryStatus, PaymentStatus } from '../../app/data/models';
import { SERVICES } from '../../app/data/content';

// Labels and Bootstrap badge colours (text-bg-*) for the grids and forms.
export const BOOKING_STATUS: Record<BookingStatus, { label: string; color: string }> = {
  pending_payment: { label: 'Awaiting payment', color: 'warning' },
  confirmed: { label: 'Confirmed', color: 'success' },
  completed: { label: 'Completed', color: 'dark' },
  cancelled: { label: 'Cancelled', color: 'secondary' },
  no_show: { label: 'No-show', color: 'danger' },
};
export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; color: string }> = {
  unpaid: { label: 'Unpaid', color: 'warning' },
  paid: { label: 'Paid', color: 'success' },
  refunded: { label: 'Refunded', color: 'secondary' },
};
export const ENQUIRY_STATUS: Record<EnquiryStatus, { label: string; color: string }> = {
  new: { label: 'New', color: 'primary' },
  replied: { label: 'Replied', color: 'success' },
  archived: { label: 'Archived', color: 'secondary' },
};
export const BOOKING_STATUS_KEYS = Object.keys(BOOKING_STATUS) as BookingStatus[];
export const PAYMENT_METHODS = [
  { value: 'razorpay', label: 'Razorpay' },
  { value: 'upi', label: 'UPI' },
  { value: 'link', label: 'Payment link' },
  { value: 'manual', label: 'Cash / other' },
] as const;
export const SESSION_FOR = [
  'Myself',
  'Me and my partner',
  'My child or teenager',
  'A family member',
];

export const serviceName = (slug: string) => SERVICES.find((s) => s.slug === slug)?.name ?? slug;

// ₹2,000
export const formatInr = (n: number) => '₹' + Math.round(n || 0).toLocaleString('en-IN');

// 10-digit Indian mobile from any input (+91 98765 43210 -> 9876543210)
export const tenDigits = (phone: string) => {
  const d = (phone || '').replace(/\D/g, '');
  return d.length > 10 ? d.slice(-10) : d;
};
