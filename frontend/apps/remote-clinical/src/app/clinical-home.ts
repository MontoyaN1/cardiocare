import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PROTOTYPE_NOTICE } from '@cardiocare/shared';

@Component({
  selector: 'cc-clinical-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './clinical-home.css',
  template: `
    <section class="cc-stack">
      <h1 class="cc-title">Módulo clínico</h1>
      <p class="cc-prose">Pacientes y episodios postoperatorios. Las vistas llegan en la fase B-2.</p>
      <p class="cc-muted">{{ notice }}</p>
      <p class="badge" data-testid="remote-loaded">remote-clinical cargado</p>
    </section>
  `,
})
export class ClinicalHome {
  protected readonly notice = PROTOTYPE_NOTICE;
}
