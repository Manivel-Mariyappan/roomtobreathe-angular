import { Injectable, computed, inject, signal } from '@angular/core';
import { DataStore } from '../../app/core/data-store';
import { sha256Hex } from './hash';

const SESSION_KEY = 'rtb.admin.session';

// Accounts come from the Admin users screen (seeded from public/data/users.json).
// Passwords are compared as SHA-256 hashes in the browser. This only keeps casual visitors out;
// it is not real security. Phase 2 replaces it with server-side authentication.
@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly store = inject(DataStore);

  readonly username = signal<string | null>(this.readSession());
  readonly unlocked = computed(() => this.username() !== null);
  readonly currentUser = computed(
    () => this.store.users().find((u) => u.username === this.username()) ?? null,
  );

  // Returns an error message, or null when the login worked.
  async login(username: string, password: string): Promise<string | null> {
    await this.store.load();
    const name = username.trim().toLowerCase();
    const user = this.store.users().find((u) => u.username.toLowerCase() === name);
    // pasted passwords often carry a stray space at either end
    const tries = [...new Set([password, password.trim()])];
    let passwordOk = false;
    for (const pw of tries)
      if (user && (await sha256Hex(pw)) === user.passwordSha256) passwordOk = true;
    if (!user || !passwordOk) return 'Incorrect username or password.';
    if (!user.active) return 'This account is disabled. Ask the owner to activate it.';
    await this.store.upsertUser({ ...user, lastLogin: new Date().toISOString() });
    this.username.set(user.username);
    try {
      sessionStorage.setItem(SESSION_KEY, user.username);
    } catch {
      /* session-only login still works for this page view */
    }
    return null;
  }

  lock(): void {
    this.username.set(null);
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }

  private readSession(): string | null {
    try {
      return typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  }
}
