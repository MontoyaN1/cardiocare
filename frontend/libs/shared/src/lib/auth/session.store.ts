import { computed, Injectable, signal } from '@angular/core';
import type { TokenResponse, UserSession } from '../api';
import { Access, allowsAccess } from './access';

const STORAGE_KEY = 'cc.session';

interface StoredSession {
  token: string;
  expiresAt: string;
  user: UserSession;
}

function isLive(s: StoredSession | null): s is StoredSession {
  return !!s && Date.parse(s.expiresAt) > Date.now();
}

function restore(): StoredSession | null {
  try {
    const raw = globalThis.sessionStorage?.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as StoredSession) : null;
    return isLive(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Sesión única de la app (singleton compartido entre shell y remotes).
 * El JWT vive en sessionStorage (se pierde al cerrar la pestaña): decisión de prototipo local.
 */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly state = signal<StoredSession | null>(restore());

  readonly user = computed<UserSession | null>(() => this.state()?.user ?? null);
  readonly isAuthenticated = computed(() => this.state() !== null);

  /** Devuelve el token vigente o null; si expiró, cierra la sesión. */
  token(): string | null {
    const s = this.state();
    if (!s) return null;
    if (!isLive(s)) {
      this.clear();
      return null;
    }
    return s.token;
  }

  set(response: TokenResponse): void {
    const next: StoredSession = { token: response.token, expiresAt: response.expiresAt, user: response.user };
    this.state.set(next);
    this.persist(next);
  }

  /** Actualiza roles/permisos con la respuesta de /auth/me sin tocar el token. */
  updateUser(user: UserSession): void {
    const s = this.state();
    if (!s) return;
    const next = { ...s, user };
    this.state.set(next);
    this.persist(next);
  }

  clear(): void {
    this.state.set(null);
    try {
      globalThis.sessionStorage?.removeItem(STORAGE_KEY);
    } catch {
      /* almacenamiento no disponible */
    }
  }

  can(access: Access | undefined): boolean {
    return allowsAccess(this.user(), access);
  }

  private persist(s: StoredSession): void {
    try {
      globalThis.sessionStorage?.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch {
      /* almacenamiento no disponible: la sesión sigue en memoria */
    }
  }
}
