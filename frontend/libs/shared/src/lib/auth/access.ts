import type { UserSession } from '../api';

/**
 * Regla de visibilidad: se cumple si el usuario tiene AL MENOS un permiso o rol listado.
 * Sin permisos ni roles declarados = basta con estar autenticado.
 * Es solo para ocultar opciones; la barrera real de seguridad es el backend (regla dura 4).
 */
export interface Access {
  readonly permissions?: readonly string[];
  readonly roles?: readonly string[];
}

export function allowsAccess(user: UserSession | null, access: Access | undefined): boolean {
  if (!user) return false;
  const perms = access?.permissions ?? [];
  const roles = access?.roles ?? [];
  if (perms.length === 0 && roles.length === 0) return true;
  const hasPerm = perms.some((p) => user.permissions?.includes(p));
  const hasRole = roles.some((r) => user.roles.includes(r));
  return hasPerm || hasRole;
}

/** Acepta solo rutas internas (evita redirecciones abiertas tras el login). */
export function safeReturnUrl(url: string | null | undefined): string {
  if (!url || !url.startsWith('/') || url.startsWith('//') || url.startsWith('/login')) return '/';
  return url;
}
