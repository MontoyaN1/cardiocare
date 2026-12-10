import { Route, Routes } from '@angular/router';
import { loadRemoteModule } from '@angular-architects/native-federation';
import { Home } from './pages/home';
import { REMOTE_UNAVAILABLE_ROUTES } from './pages/remote-unavailable';
import { REMOTE_DEFINITIONS, RemoteDefinition } from './remotes/remote-registry';

/** Carga el remote en runtime; si no responde, el shell degrada a una página de aviso (no se rompe). */
export function remoteRoute(def: RemoteDefinition): Route {
  return {
    path: def.path,
    loadChildren: () =>
      loadRemoteModule<{ routes: Routes }>(def.name, def.exposedModule)
        .then((module) => module.routes)
        .catch(() => REMOTE_UNAVAILABLE_ROUTES),
  };
}

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Home },
  ...REMOTE_DEFINITIONS.map(remoteRoute),
  { path: '**', redirectTo: '' },
];
