import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { form, FormField, maxLength, submit, validate } from '@angular/forms/signals';
import { Field } from '@cardiocare/shared';
import { CareModal } from './care-modal';

export const REASON_MAX = 500;

/**
 * Confirmación centrada (Cancelar / acción). Con `reasonLabel` exige un motivo antes de confirmar,
 * p. ej. para anular un registro clínico sin borrarlo.
 */
@Component({
  selector: 'cc-confirm-dialog',
  imports: [CareModal, FormField, Field],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <cc-care-modal [heading]="heading()" [confirm]="true" [testId]="testId()" (closed)="cancelled.emit()">
      <form class="cc-stack confirm" novalidate (submit)="onSubmit($event)">
        <p class="cc-muted">{{ message() }}</p>
        @if (reasonLabel(); as label) {
          <cc-field [label]="label" inputId="confirm-reason" [required]="true" [error]="reasonError()">
            <textarea
              id="confirm-reason"
              class="cc-input"
              rows="3"
              [formField]="f.reason"
              [attr.aria-invalid]="!!reasonError()"
            ></textarea>
          </cc-field>
        }
        @if (error()) {
          <p class="cc-alert cc-alert--error" role="alert" data-testid="confirm-error">{{ error() }}</p>
        }
        <div class="confirm-actions">
          <button type="button" class="cc-btn cc-btn--ghost cc-hit" data-testid="confirm-cancel" (click)="cancelled.emit()">Cancelar</button>
          <button type="submit" class="cc-btn cc-btn--danger cc-hit" data-testid="confirm-accept" [disabled]="busy()">
            {{ busy() ? 'Procesando…' : actionLabel() }}
          </button>
        </div>
      </form>
    </cc-care-modal>
  `,
  styles: `
    .confirm {
      text-align: center;
    }
    .confirm cc-field {
      text-align: start;
    }
    .confirm-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--cc-space-3);
    }
  `,
})
export class ConfirmDialog {
  readonly heading = input.required<string>();
  readonly message = input.required<string>();
  readonly actionLabel = input('Confirmar');
  readonly reasonLabel = input<string | null>(null);
  readonly busy = input(false);
  readonly error = input('');
  readonly testId = input<string | null>('confirm-dialog');
  readonly confirmed = output<string>();
  readonly cancelled = output<void>();

  protected readonly model = signal({ reason: '' });
  protected readonly f = form(this.model, (p) => {
    validate(p.reason, ({ value }) =>
      this.reasonLabel() && value().trim() === '' ? { kind: 'required', message: 'Indica el motivo.' } : undefined,
    );
    maxLength(p.reason, REASON_MAX, { message: `Máximo ${REASON_MAX} caracteres.` });
  });

  protected reasonError(): string | null {
    const state = this.f.reason();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void submit(this.f, async () => {
      this.confirmed.emit(this.model().reason.trim());
    });
  }
}
