import { CONCERNS, SERVICES } from '../data/content';

export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
// for prices shown to clients: the discovery call reads "Free", not "₹0"
export const fee = (n: number) => (n ? inr(n) : 'Free');
export const serviceBySlug = (slug: string) => SERVICES.find((s) => s.slug === slug)!;
export const concernBySlug = (slug: string) => CONCERNS.find((c) => c.slug === slug)!;
