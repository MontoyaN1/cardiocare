import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from '@cardiocare/shared';

let nextId = 0;

/** Modal del dominio de cuidado: título, cierre con X, clic fuera o Escape. */
@Component({
  selector: 'cc-care-modal',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="cc-modal-backdrop" (click)="closed.emit()">
      <div
        class="cc-modal cc-card cc-stack"
        [class.cc-modal--wide]="wide()"
        [class.cc-modal--confirm]="confirm()"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="titleId"
        [attr.data-testid]="testId()"
        (click)="$event.stopPropagation()"
      >
        <div class="cc-toolbar">
          <h2 class="cc-title" [id]="titleId">{{ heading() }}</h2>
          <button type="button" class="cc-btn cc-btn--ghost cc-btn--icon cc-hit" aria-label="Cerrar" (click)="closed.emit()">
            <cc-icon name="x" />
          </button>
        </div>
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .cc-modal--confirm {
      width: min(100%, 28rem);
    }
  `,
})
export class CareModal {
  readonly heading = input.required<string>();
  readonly wide = input(false);
  readonly confirm = input(false);
  readonly testId = input<string | null>(null);
  readonly closed = output<void>();

  protected readonly titleId = `care-modal-title-${nextId++}`;
}
