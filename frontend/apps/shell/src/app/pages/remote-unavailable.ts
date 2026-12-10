import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Routes } from '@angular/router';

/** Se muestra cuando un remote no responde: el resto del shell sigue operativo. */
@Component({
  selector: 'cc-remote-unavailable',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="cc-card cc-stack" role="alert">
      <h2 class="cc-title">Módulo no disponible</h2>
      <p class="cc-prose">
        No se pudo cargar este módulo. El resto de la aplicación sigue funcionando; inténtalo de nuevo en unos segundos.
      </p>
    </section>
  `,
})
export class RemoteUnavailable {}

export const REMOTE_UNAVAILABLE_ROUTES: Routes = [{ path: '**', component: RemoteUnavailable }];
