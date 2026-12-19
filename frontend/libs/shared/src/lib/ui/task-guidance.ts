import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Tarea } from '../api';

/**
 * Guía de ejecución de una actividad: qué hacer y cómo, qué no hacer e información relevante.
 * Los apartados vacíos se muestran como «Sin información disponible» (no se rellenan).
 */
@Component({
  selector: 'cc-task-guidance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './task-guidance.css',
  template: `
    <div class="guidance" data-testid="task-guidance">
      @if (task().description) {
        <p class="summary">{{ task().description }}</p>
      }
      @for (s of sections(); track s.key) {
        <section class="block" [attr.data-kind]="s.key">
          <h4 class="block__title">{{ s.title }}</h4>
          @if (s.text) {
            <p class="block__text">{{ s.text }}</p>
          } @else {
            <p class="block__text block__text--empty">Sin información disponible</p>
          }
        </section>
      }
    </div>
  `,
})
export class TaskGuidance {
  readonly task = input.required<Tarea>();

  protected readonly sections = computed(() => {
    const t = this.task();
    return [
      { key: 'do', title: 'Qué hacer y cómo', text: t.instructions?.trim() ?? '' },
      { key: 'dont', title: 'Qué no hacer / precauciones', text: t.precautions?.trim() ?? '' },
      { key: 'info', title: 'Información relevante', text: t.relevantInfo?.trim() ?? '' },
    ];
  });
}
