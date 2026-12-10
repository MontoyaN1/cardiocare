import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PROTOTYPE_NOTICE } from '@cardiocare/shared';

@Component({
  selector: 'cc-care-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './care-home.css',
  template: `
    <section class="cc-stack">
      <h1 class="cc-title">Módulo de cuidado</h1>
      <p class="cc-prose">Signos vitales, notas, actividades y borrador de IA. Las vistas llegan en la(s) fase(s) B-3 y B-5.</p>
      <p class="cc-muted">{{ notice }}</p>
      <p class="badge" data-testid="remote-loaded">remote-care cargado</p>
    </section>
  `,
})
export class CareHome {
  protected readonly notice = PROTOTYPE_NOTICE;
}
