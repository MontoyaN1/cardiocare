import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PROTOTYPE_NOTICE } from '@cardiocare/shared';

@Component({
  selector: 'cc-admin-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './admin-home.css',
  template: `
    <section class="cc-stack">
      <h1 class="cc-title">Módulo de administración</h1>
      <p class="cc-prose">Usuarios, roles y auditoría. Las vistas llegan en la(s) fase(s) B-4.</p>
      <p class="cc-muted">{{ notice }}</p>
      <p class="badge" data-testid="remote-loaded">remote-admin cargado</p>
    </section>
  `,
})
export class AdminHome {
  protected readonly notice = PROTOTYPE_NOTICE;
}
