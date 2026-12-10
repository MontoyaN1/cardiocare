import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { NoticeService } from '../notice/notice.service';
import { Access } from './access';
import { SessionStore } from './session.store';

/** Exige sesión; si no hay, redirige al login recordando la ruta pedida. */
export const authGuard: CanActivateFn = (_route, state) => {
  const store = inject(SessionStore);
  const router = inject(Router);
  return store.isAuthenticated() ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Exige sesión Y al menos un permiso/rol de `access`; si falta, avisa y vuelve al inicio. */
export function permissionGuard(access: Access): CanActivateFn {
  return (_route, state) => {
    const store = inject(SessionStore);
    const router = inject(Router);
    const notice = inject(NoticeService);
    if (!store.isAuthenticated()) {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }
    if (store.can(access)) return true;
    notice.show('No tienes permiso para ver esa sección.', 'warning');
    return router.createUrlTree(['/']);
  };
}

/**
 * Igual que `permissionGuard` pero como `canMatch`: se evalúa ANTES de resolver `loadChildren`,
 * así el código de un remote no autorizado ni siquiera se descarga. Úsalo en rutas con carga diferida.
 */
export function permissionMatch(access: Access): CanMatchFn {
  return (_route, segments) => {
    const store = inject(SessionStore);
    const router = inject(Router);
    const notice = inject(NoticeService);
    if (!store.isAuthenticated()) {
      const returnUrl = '/' + segments.map((s) => s.path).join('/');
      return router.createUrlTree(['/login'], { queryParams: { returnUrl } });
    }
    if (store.can(access)) return true;
    notice.show('No tienes permiso para ver esa sección.', 'warning');
    return router.createUrlTree(['/']);
  };
}

/** Rutas para no autenticados (login): si ya hay sesión, va al inicio. */
export const guestGuard: CanActivateFn = () => {
  const store = inject(SessionStore);
  const router = inject(Router);
  return store.isAuthenticated() ? router.createUrlTree(['/']) : true;
};
