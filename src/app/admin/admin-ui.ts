import { BookingRecord, BookingStatus, EnquiryStatus, PaymentStatus } from '../data/models';
import { SERVICES } from '../data/content';
import { fmtDate, fmtTime } from '../core/availability';

export const BOOKING_STATUS: Record<BookingStatus, { label: string; cls: string; icon: string }> = {
  pending_payment: { label: 'Awaiting payment', cls: 'st-warn', icon: 'clock' },
  confirmed: { label: 'Confirmed', cls: 'st-good', icon: 'check' },
  completed: { label: 'Completed', cls: 'st-muted', icon: 'check' },
  cancelled: { label: 'Cancelled', cls: 'st-bad', icon: 'alert' },
  no_show: { label: 'No-show', cls: 'st-bad', icon: 'alert' },
};
export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; cls: string }> = {
  unpaid: { label: 'Unpaid', cls: 'st-warn' }, paid: { label: 'Paid', cls: 'st-good' }, refunded: { label: 'Refunded', cls: 'st-muted' },
};
export const ENQUIRY_STATUS: Record<EnquiryStatus, { label: string; cls: string }> = {
  new: { label: 'New', cls: 'st-warn' }, replied: { label: 'Replied', cls: 'st-good' }, archived: { label: 'Archived', cls: 'st-muted' },
};
export const STATUS_KEYS = Object.keys(BOOKING_STATUS) as BookingStatus[];

export const serviceName = (slug: string) => SERVICES.find((s) => s.slug === slug)?.name ?? slug;
export const when = (b: Pick<BookingRecord, 'date' | 'time'>) => `${fmtDate(b.date)} · ${fmtTime(b.time)}`;

export function download(filename: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function toCsv(rows: BookingRecord[]): string {
  const head = ['Booking ID', 'Session date', 'Time (IST)', 'Service', 'Minutes', 'Amount (INR)', 'Status', 'Payment', 'Payment method', 'Payment ref',
    'Client', 'Email', 'Phone', 'First session', 'Session for', 'Client notes', 'Meeting link', 'Admin notes', 'Source', 'Created'];
  const q = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const body = rows.map((b) => [b.id, b.date, b.time, serviceName(b.service), b.minutes, b.amount, BOOKING_STATUS[b.status].label, PAYMENT_STATUS[b.payment.status].label,
    b.payment.method, b.payment.reference, b.name, b.email, b.phone, b.firstSession ? 'Yes' : 'No', b.sessionFor, b.notes, b.meetingLink, b.adminNotes, b.source, b.createdAt].map(q).join(','));
  return '\ufeff' + [head.join(','), ...body].join('\r\n');
}
