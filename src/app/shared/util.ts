import { CONCERNS, SERVICES } from '../data/content';

export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
export const serviceBySlug = (slug: string) => SERVICES.find((s) => s.slug === slug)!;
export const concernBySlug = (slug: string) => CONCERNS.find((c) => c.slug === slug)!;
