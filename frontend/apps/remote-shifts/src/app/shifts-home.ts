import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PROTOTYPE_NOTICE } from '@cardiocare/shared';

@Component({
  selector: 'cc-shifts-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './shifts-home.css',
  template: `
    <section class="cc-stack">
      <h1 class="cc-title">Módulo de turnos</h1>
      <p class="cc-prose">Turnos, asignaciones y entrega SBAR. Las vistas llegan en la(s) fase(s) B-4.</p>
      <p class="cc-muted">{{ notice }}</p>
      <p class="badge" data-testid="remote-loaded">remote-shifts cargado</p>
    </section>
  `,
})
export class ShiftsHome {
  protected readonly notice = PROTOTYPE_NOTICE;
}
