import { Route, Routes } from '@angular/router';
import { loadRemoteModule } from '@angular-architects/native-federation';
import { authGuard, guestGuard, permissionMatch } from '@cardiocare/shared';
import { Docs } from './pages/docs';
import { Home } from './pages/home';
import { Login } from './pages/login';
import { REMOTE_UNAVAILABLE_ROUTES } from './pages/remote-unavailable';
import { REMOTE_DEFINITIONS, RemoteDefinition } from './remotes/remote-registry';

/**
 * Carga el remote en runtime solo si la sesión lo permite: `canMatch` corre ANTES de `loadChildren`,
 * por lo que el código de un remote no autorizado no se descarga (canActivate correría después).
 * Si el remote no responde, el shell degrada a una página de aviso (no se rompe).
 */
export function remoteRoute(def: RemoteDefinition): Route {
  return {
    path: def.path,
    canMatch: [permissionMatch(def.access)],
    loadChildren: () =>
      loadRemoteModule<{ routes: Routes }>(def.name, def.exposedModule)
        .then((module) => module.routes)
        .catch(() => REMOTE_UNAVAILABLE_ROUTES),
  };
}

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], component: Login },
  { path: '', pathMatch: 'full', canActivate: [authGuard], component: Home },
  { path: 'documentacion', canActivate: [authGuard], component: Docs },
  ...REMOTE_DEFINITIONS.map(remoteRoute),
  { path: '**', redirectTo: '' },
];
