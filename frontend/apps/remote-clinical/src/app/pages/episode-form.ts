import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { form, FormField, required, submit, validate } from '@angular/forms/signals';
import { Field, toDateTimeLocalValue } from '@cardiocare/shared';
import { ClinicalApi } from '../data/clinical.api';

function saveErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa la fecha de ingreso.';
    if (error.status === 403) return 'No tienes permiso para crear episodios.';
    if (error.status === 404) return 'El paciente ya no existe.';
    if (error.status === 409) return 'El servidor rechazó el episodio por un conflicto con los datos existentes.';
  }
  return 'No se pudo crear el episodio. Inténtalo de nuevo.';
}

/** Formulario en línea para abrir un episodio postoperatorio de un paciente. */
@Component({
  selector: 'cc-episode-form',
  imports: [FormField, Field],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './episode-form.css',
  template: `
    <form class="cc-card cc-stack" novalidate (submit)="onSubmit($event)">
      <h3 class="cc-title">Nuevo episodio</h3>
      <cc-field label="Fecha y hora de ingreso" inputId="ef-admission" [required]="true" [error]="admissionError()">
        <input
          id="ef-admission"
          class="cc-input"
          type="datetime-local"
          [formField]="f.admissionDate"
          [attr.aria-invalid]="!!admissionError()"
        />
      </cc-field>

      @if (formError()) {
        <p class="cc-alert cc-alert--error" role="alert" data-testid="episode-error">{{ formError() }}</p>
      }

      <div class="actions cc-cluster">
        <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="saving()">
          {{ saving() ? 'Guardando…' : 'Crear episodio' }}
        </button>
        <button class="cc-btn cc-hit" type="button" (click)="cancelled.emit()">Cancelar</button>
      </div>
    </form>
  `,
})
export class EpisodeForm {
  private readonly api = inject(ClinicalApi);

  readonly patientId = input.required<number>();
  readonly created = output<void>();
  readonly cancelled = output<void>();

  protected readonly model = signal({ admissionDate: toDateTimeLocalValue(new Date()) });
  protected readonly f = form(this.model, (p) => {
    required(p.admissionDate, { message: 'Indica la fecha y hora de ingreso.' });
    validate(p.admissionDate, ({ value }) =>
      value() && Number.isNaN(new Date(value()).getTime()) ? { kind: 'invalid-date', message: 'Fecha no válida.' } : undefined,
    );
  });

  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected admissionError(): string | null {
    const state = this.f.admissionDate();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void submit(this.f, async () => {
      this.formError.set('');
      this.saving.set(true);
      try {
        await new Promise<void>((resolve, reject) =>
          this.api
            .createEpisode({
              patientId: this.patientId(),
              admissionDate: new Date(this.model().admissionDate).toISOString(),
            })
            .subscribe({ next: () => resolve(), error: reject }),
        );
        this.created.emit();
      } catch (error) {
        this.formError.set(saveErrorMessage(error));
      } finally {
        this.saving.set(false);
      }
    });
  }
}
