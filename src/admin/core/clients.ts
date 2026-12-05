import { tenDigits } from './labels';

// The same person across bookings and enquiries: same email, or same mobile number.
export function sameClient(
  a: { email: string; phone: string },
  b: { email: string; phone: string },
): boolean {
  const email = (x: string) => x.trim().toLowerCase();
  if (a.email && email(a.email) === email(b.email)) return true;
  const pa = tenDigits(a.phone);
  return pa.length === 10 && pa === tenDigits(b.phone);
}
