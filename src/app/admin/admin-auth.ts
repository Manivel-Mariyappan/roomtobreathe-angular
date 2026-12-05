import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { DataStore } from '../core/data-store';

const KEY = 'rtb-admin-session';
const HOURS = 8;

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * DEMO-ONLY admin sign-in: compares a SHA-256 hash stored in settings.json, inside the browser.
 * This keeps casual visitors out of the dashboard UI. It is NOT real security, because the data itself is in the browser.
 * Replace it with server-side authentication when the backend is built (see REQUIREMENTS.md section 7).
 */
@Injectable({ providedIn: 'root' })
export class AdminAuth {
  private readonly store = inject(DataStore);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly user = signal<string | null>(this.restore());

  private restore(): string | null {
    if (!this.browser) return null;
    try {
      const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { email: string; exp: number } | null;
      return s && s.exp > Date.now() ? s.email : null;
    } catch { return null; }
  }

  async login(email: string, password: string): Promise<boolean> {
    await this.store.load();
    const admin = this.store.settings()?.admin;
    const ok = !!admin && admin.email.toLowerCase() === email.trim().toLowerCase() && (await sha256(password)) === admin.passwordSha256;
    if (ok) {
      sessionStorage.setItem(KEY, JSON.stringify({ email: admin.email, exp: Date.now() + HOURS * 3600000 }));
      this.user.set(admin.email);
    }
    return ok;
  }

  logout() { if (this.browser) sessionStorage.removeItem(KEY); this.user.set(null); }
}

export const adminGuard: CanActivateFn = (_r, state) => {
  const auth = inject(AdminAuth);
  if (auth.user()) return true;
  return inject(Router).createUrlTree(['/admin/login'], { queryParams: { next: state.url } });
};
