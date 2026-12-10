import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/app-info';
import { NoticeService } from '../notice/notice.service';
import { SessionStore } from './session.store';

const LOGIN_URL = `${API_BASE_URL}/auth/login`;

/** Destino real del usuario: si hay una navegación en curso (arranque), esa; si no, la URL actual. */
function currentTarget(router: Router): string {
  const nav = router.currentNavigation();
  return nav ? router.serializeUrl(nav.finalUrl ?? nav.extractedUrl) : router.url;
}

/**
 * - Agrega el JWT solo a peticiones de la API (nunca a otros orígenes ni al login).
 * - 401 → cierra la sesión y lleva al login conservando la ruta de retorno.
 * - 403 → aviso genérico; la sesión sigue activa.
 * Los mensajes son fijos: jamás se muestra ni registra el cuerpo del error (puede ser clínico).
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const store = inject(SessionStore);
  const router = inject(Router);
  const notice = inject(NoticeService);

  const isApi = req.url.startsWith(`${API_BASE_URL}/`);
  const isLogin = req.url === LOGIN_URL;
  const token = isApi && !isLogin ? store.token() : null;
  const outgoing = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && isApi && !isLogin) {
        if (error.status === 401) {
          store.clear();
          if (!router.url.startsWith('/login')) {
            notice.show('Tu sesión terminó. Inicia sesión de nuevo.', 'warning');
            void router.navigate(['/login'], { queryParams: { returnUrl: currentTarget(router) } });
          }
        } else if (error.status === 403) {
          notice.show('No tienes permiso para realizar esta acción.', 'error');
        }
      }
      return throwError(() => error);
    }),
  );
};
