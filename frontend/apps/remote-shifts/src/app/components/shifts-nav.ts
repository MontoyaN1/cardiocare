import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionStore } from '@cardiocare/shared';

/**
 * Marco del dominio de turnos: navegación interna según permisos + contenido. Es la ruta raíz del
 * remote, así los enlaces relativos funcionan igual en modo independiente y montado en `/shifts`.
 */
@Component({
  selector: 'cc-shifts-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './shifts-nav.css',
  template: `
    <div class="cc-stack">
      <nav class="cc-cluster" aria-label="Turnos">
        @if (canShifts()) {
          <a class="cc-btn cc-hit" routerLink="." routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">Turnos</a>
        }
        @if (canHandovers()) {
          <a class="cc-btn cc-hit" routerLink="handovers" routerLinkActive="active" ariaCurrentWhenActive="page">Entregas de turno</a>
        }
      </nav>
      <router-outlet />
    </div>
  `,
})
export class ShiftsLayout {
  private readonly session = inject(SessionStore);
  protected readonly canShifts = computed(() => this.session.can({ permissions: ['shifts:read'] }));
  protected readonly canHandovers = computed(() => this.session.can({ permissions: ['handovers:read'] }));
}
