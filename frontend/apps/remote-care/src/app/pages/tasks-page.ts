import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '@cardiocare/shared';
import { TaskPanel } from '../components/task-panel';

/** Actividades de todos los episodios (seguimiento y vencidas), con enlace a cada episodio. */
@Component({
  selector: 'cc-tasks-page',
  imports: [RouterLink, TaskPanel, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './episode-care.css',
  template: `
    <section class="cc-stack">
      <a class="cc-back cc-btn cc-btn--ghost cc-hit" routerLink="..">
        <cc-icon name="back" />
        Volver
      </a>
      <div class="cc-card cc-stack">
        <div class="cc-toolbar">
          <h2 class="cc-title">Actividades</h2>
          <a class="cc-help-link" href="/documentacion#cuidado">¿Cómo funciona Cuidado?</a>
        </div>
        <cc-task-panel />
      </div>
    </section>
  `,
})
export class TasksPage {}
