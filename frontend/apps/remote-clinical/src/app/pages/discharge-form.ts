import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { form, FormField, maxLength, required, submit, validate } from '@angular/forms/signals';
import { Field, formatDateTime, toDateTimeLocalValue } from '@cardiocare/shared';
import { ClinicalApi } from '../data/clinical.api';

export const DISCHARGE_TEXT_MAX = 2000;

function saveErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa la fecha y los textos del alta.';
    if (error.status === 403) return 'Tu rol no puede autorizar altas.';
    if (error.status === 404) return 'El episodio ya no existe.';
    if (error.status === 409) return 'El episodio ya está cerrado o ya tiene un alta registrada.';
  }
  return 'No se pudo registrar el alta. Inténtalo de nuevo.';
}

/**
 * Alta hospitalaria (funcionalidad demostrativa): decisión del médico autorizado que cierra el episodio.
 * No contiene datos clínicos nuevos ni texto generado por IA: solo instrucciones de egreso escritas por la persona.
 */
@Component({
  selector: 'cc-discharge-form',
  imports: [FormField, Field],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './discharge-form.css',
  template: `
    <form class="cc-card cc-stack" novalidate (submit)="onSubmit($event)" [attr.aria-label]="'Alta del episodio ' + episodeId()">
      <h3 class="cc-title">Registrar alta · episodio #{{ episodeId() }}</h3>
      <p class="cc-alert cc-alert--warning" role="note">
        Esta acción cierra el episodio y no se puede deshacer. Es una función demostrativa, sin validez clínica real.
      </p>

      <cc-field label="Fecha y hora del egreso" inputId="dc-date" [required]="true" [error]="err('dischargeDate')">
        <input id="dc-date" class="cc-input" type="datetime-local" [formField]="f.dischargeDate" [attr.aria-invalid]="!!err('dischargeDate')" />
      </cc-field>

      <cc-field label="Instrucciones de cuidado" inputId="dc-instructions" [error]="err('instructions')">
        <textarea id="dc-instructions" class="cc-input" rows="3" [formField]="f.instructions" [attr.aria-invalid]="!!err('instructions')"></textarea>
      </cc-field>

      <cc-field label="Seguimiento ambulatorio" inputId="dc-follow-up" [error]="err('followUp')">
        <textarea id="dc-follow-up" class="cc-input" rows="3" [formField]="f.followUp" [attr.aria-invalid]="!!err('followUp')"></textarea>
      </cc-field>

      <div class="cc-stack">
        <label class="check">
          <input id="dc-confirm" type="checkbox" [formField]="f.confirmed" [attr.aria-invalid]="!!err('confirmed')" />
          <span>Confirmo el alta: entiendo que cierra el episodio y no se puede deshacer.</span>
        </label>
        @if (err('confirmed'); as message) {
          <p class="cc-alert cc-alert--error" role="alert">{{ message }}</p>
        }
      </div>

      @if (formError()) {
        <p class="cc-alert cc-alert--error" role="alert" data-testid="discharge-error">{{ formError() }}</p>
      }

      <div class="actions cc-cluster">
        <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="saving()">
          {{ saving() ? 'Registrando…' : 'Registrar alta' }}
        </button>
        <button class="cc-btn cc-hit" type="button" (click)="cancelled.emit()">Cerrar</button>
      </div>
    </form>
  `,
})
export class DischargeForm {
  private readonly api = inject(ClinicalApi);

  readonly episodeId = input.required<number>();
  /** Fecha de ingreso (ISO) para impedir un egreso anterior. */
  readonly admissionDate = input<string | null>(null);

  readonly discharged = output<void>();
  /** El estado del episodio cambió en el servidor (409/404): quien aloja el formulario debe recargarlo. */
  readonly stale = output<void>();
  readonly cancelled = output<void>();

  protected readonly model = signal({
    dischargeDate: toDateTimeLocalValue(new Date()),
    instructions: '',
    followUp: '',
    confirmed: false,
  });

  protected readonly f = form(this.model, (p) => {
    required(p.dischargeDate, { message: 'Indica la fecha y hora del egreso.' });
    validate(p.dischargeDate, ({ value }) => {
      const at = new Date(value()).getTime();
      if (value() && Number.isNaN(at)) return { kind: 'invalid-date', message: 'Fecha no válida.' };
      const admission = this.admissionDate();
      if (value() && admission && at < new Date(admission).getTime()) {
        return { kind: 'before-admission', message: `El egreso no puede ser anterior al ingreso (${formatDateTime(admission)}).` };
      }
      return undefined;
    });
    maxLength(p.instructions, DISCHARGE_TEXT_MAX, { message: `Máximo ${DISCHARGE_TEXT_MAX} caracteres.` });
    maxLength(p.followUp, DISCHARGE_TEXT_MAX, { message: `Máximo ${DISCHARGE_TEXT_MAX} caracteres.` });
    validate(p.confirmed, ({ value }) => (value() ? undefined : { kind: 'unconfirmed', message: 'Confirma el alta para continuar.' }));
  });

  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected err(field: 'dischargeDate' | 'instructions' | 'followUp' | 'confirmed'): string | null {
    const state = this.f[field]();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void submit(this.f, async () => {
      this.formError.set('');
      this.saving.set(true);
      const m = this.model();
      const body = {
        dischargeDate: new Date(m.dischargeDate).toISOString(),
        ...(m.instructions.trim() ? { instructions: m.instructions.trim() } : {}),
        ...(m.followUp.trim() ? { followUp: m.followUp.trim() } : {}),
      };
      try {
        await new Promise<void>((resolve, reject) =>
          this.api.discharge(this.episodeId(), body).subscribe({ next: () => resolve(), error: reject }),
        );
        this.discharged.emit();
      } catch (error) {
        this.formError.set(saveErrorMessage(error));
        if (error instanceof HttpErrorResponse && (error.status === 409 || error.status === 404)) this.stale.emit();
      } finally {
        this.saving.set(false);
      }
    });
  }
}
