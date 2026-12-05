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
export interface Therapist {
  name: string;
  role: string;
  credentials: string;
  bio: string[];
  focus: string[];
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
}
export interface Booking {
  daysAhead: number;
  minNoticeHours: number;
  weekly: Record<string, string[]>;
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
export type BookingStatus = 'pending_payment' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export interface BookingRecord {
  id: string; // e.g. RTB-7K3Q9
  createdAt: string; // ISO timestamp
  service: string; // service slug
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
  source: 'website' | 'admin';
  demo?: boolean;
}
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
  status: EnquiryStatus;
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
    weekly: Record<string, string[]>;
  };
  blocked: BlockedDate[];
  payments: {
    razorpayKeyId: string;
    upiId: string;
    currency: 'INR';
    businessName: string;
    themeColor: string;
  };
}
export type AdminRole = 'Owner' | 'Therapist' | 'Front desk';
export interface AdminUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  mobile: string;
  role: AdminRole;
  active: boolean;
  lastLogin: string | null;
  createdAt: string;
  passwordSha256: string; // demo only: replaced by server-side auth in Phase 2
}
export interface StoreData {
  version: number;
  settings: StoreSettings;
  bookings: BookingRecord[];
  enquiries: Enquiry[];
  users: AdminUser[];
}
