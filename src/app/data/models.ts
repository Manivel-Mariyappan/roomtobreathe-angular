export interface Site {
  name: string;
  tagline: string;
  url: string;
  email: string;
  phone: string;
  whatsapp: string;
  city: string;
  region: string;
  country: string;
  hours: string;
  formEndpoint: string;
  freeIntroCall: boolean;
  social: { instagram: string; linkedin: string; facebook: string; youtube: string };
}
export type SessionMode = 'online' | 'in_person';
export interface Therapist {
  id: string;
  name: string;
  role: string;
  credentials: string;
  rciNumber: string;
  bio: string[];
  focus: string[];
  languages: string[];
  services: string[]; // service slugs this therapist takes
  modes: SessionMode[];
  weekly: Record<string, string[]>; // start times per day, IST
  daysOff: BlockedDate[];
  active: boolean;
  order: number;
}
export interface Service {
  slug: string;
  name: string;
  short: string;
  duration: string;
  durationIso: string;
  minutes: number;
  price: number;
  featured: boolean;
  badge: string;
  icon: string;
  points: string[];
  description: string[];
  forWhom: string[];
  closing: string;
  modes: SessionMode[];
  active: boolean;
  order: number;
}
export interface Booking {
  daysAhead: number;
  minNoticeHours: number;
  paymentLinks: Record<string, string>;
  upiId: string;
}
export interface TitledText {
  title: string;
  text: string;
}
export interface Concern {
  slug: string;
  name: string;
  icon: string;
  card: string;
  keywords: string;
  lead: string;
  intro: string[];
  signs: string[];
  understanding: string[];
  helpIntro: string;
  helps: string[];
  note: string;
  approaches: TitledText[];
  cardsTitle: string;
  cards: TitledText[];
  closingTitle: string;
  closing: string;
  service: string;
}
export interface Faq {
  q: string;
  a: string[];
}
export type PolicyItem = TitledText;

/* ---------- Data store (JSON now, API later) ---------- */
// a dated comment left by someone in the admin
export interface AdminNote {
  at: string; // ISO timestamp
  by: string;
  text: string;
}
// consent and the details we need before a first session
export interface Intake {
  emergencyName: string;
  emergencyPhone: string;
  guardianConsent: boolean; // a parent or guardian agreed for a client under 18
  consentAt: string; // when consent was given ('' = not yet)
  consentVersion: string;
  consentBy: string; // 'client' when given while booking, or the admin who recorded it
}
export type BookingStatus = 'pending_payment' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export interface BookingRecord {
  id: string; // e.g. RTB-7K3Q9
  createdAt: string; // ISO timestamp
  service: string; // service slug
  therapistId: string;
  mode: SessionMode;
  date: string; // YYYY-MM-DD (IST)
  time: string; // HH:mm (IST)
  minutes: number;
  amount: number; // INR
  name: string;
  email: string;
  phone: string;
  firstSession: boolean;
  sessionFor: string;
  notes: string;
  status: BookingStatus;
  payment: {
    status: PaymentStatus;
    method: 'razorpay' | 'upi' | 'link' | 'manual' | '';
    reference: string;
    paidAt: string;
  };
  meetingLink: string;
  adminNotes: string;
  // what to pick up next time, and when the client should come back
  nextVisit?: { date: string; notes: string };
  enquiryId?: string; // booked from this enquiry
  intake?: Intake;
  source: 'website' | 'admin';
  demo?: boolean;
}
export type EnquiryChannel = 'website' | 'whatsapp' | 'phone' | 'email' | 'walk_in' | 'instagram';
export type EnquiryStatus = 'new' | 'replied' | 'archived';
export interface Enquiry {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  replyBy: string;
  channel?: EnquiryChannel; // missing on older records, which all came from the website
  status: EnquiryStatus;
  comments?: AdminNote[];
  followUp?: string; // YYYY-MM-DD, empty when nothing is planned
  bookingId?: string; // the session booked from this enquiry
  demo?: boolean;
}
export interface BlockedDate {
  date: string;
  reason: string;
}
export interface StoreSettings {
  availability: {
    daysAhead: number;
    minNoticeHours: number;
    holdMinutes: number;
    bufferMinutes: number; // free time a therapist needs between sessions
  };
  blocked: BlockedDate[]; // practice closures, for every therapist
  inPerson: InPersonInfo;
  payments: {
    razorpayKeyId: string;
    upiId: string;
    currency: 'INR';
    businessName: string;
    themeColor: string;
  };
}
export interface InPersonInfo {
  location: string; // short, shown on the website, e.g. "Anna Nagar, Chennai"
  address: string; // full address, shared once a session is booked
  mapUrl: string;
  note: string;
  rooms: number; // in-person sessions that can run at the same time
}
export type AdminRole = 'Owner' | 'Therapist' | 'Front desk';
export interface AdminUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  mobile: string;
  role: AdminRole;
  therapistId?: string; // for Therapist logins: whose sessions they see
  active: boolean;
  lastLogin: string | null;
  createdAt: string;
  passwordSha256: string; // demo only: replaced by server-side auth in Phase 2
}
export interface StoreData {
  version: number;
  settings: StoreSettings;
  services: Service[];
  therapists: Therapist[];
  bookings: BookingRecord[];
  enquiries: Enquiry[];
  users: AdminUser[];
}
