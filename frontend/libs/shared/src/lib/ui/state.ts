import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export type StateKind = 'loading' | 'error' | 'empty';

const DEFAULT_MESSAGES: Record<StateKind, string> = {
  loading: 'Cargando…',
  error: 'No se pudo cargar la información.',
  empty: 'No hay resultados.',
};

/** Estado de una vista de datos: cargando, error (con reintento) o vacío. Mensajes genéricos, sin datos clínicos. */
@Component({
  selector: 'cc-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './state.css',
  template: `
    @switch (kind()) {
      @case ('loading') {
        <p class="state cc-muted" role="status">{{ text() }}</p>
      }
      @case ('error') {
        <div class="state cc-alert cc-alert--error cc-cluster" role="alert">
          <span>{{ text() }}</span>
          @if (retryable()) {
            <button class="cc-btn cc-hit" type="button" (click)="retry.emit()">Reintentar</button>
          }
        </div>
      }
      @case ('empty') {
        <p class="state cc-muted">{{ text() }}</p>
      }
    }
  `,
})
export class State {
  readonly kind = input.required<StateKind>();
  readonly message = input<string>('');
  readonly retryable = input(true);
  readonly retry = output<void>();

  protected text(): string {
    return this.message() || DEFAULT_MESSAGES[this.kind()];
  }
}
