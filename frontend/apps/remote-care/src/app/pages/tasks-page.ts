import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TaskPanel } from '../components/task-panel';

/** Actividades de todos los episodios (seguimiento y vencidas), con enlace a cada episodio. */
@Component({
  selector: 'cc-tasks-page',
  imports: [RouterLink, TaskPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './episode-care.css',
  template: `
    <section class="cc-stack">
      <a class="back cc-hit" routerLink="..">← Volver al seguimiento</a>
      <cc-task-panel />
    </section>
  `,
})
export class TasksPage {}
