import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FieldTree, form, FormField, maxLength, required, submit, validate } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { Field, Icon, NoticeService, PacienteNuevo } from '@cardiocare/shared';
import { ClinicalApi } from '../data/clinical.api';

const DOCUMENT_TYPES = ['CC', 'TI', 'CE', 'PA'] as const;
const SEXES = [
  { value: '', label: 'Sin especificar' },
  { value: 'F', label: 'Femenino' },
  { value: 'M', label: 'Masculino' },
] as const;

const DUPLICATE_MESSAGE = 'Ya existe un paciente con ese tipo y número de documento.';

/** Mensajes fijos por estado HTTP: nunca se muestra el cuerpo del error del servidor. */
function saveErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa los datos del formulario.';
    if (error.status === 403) return 'No tienes permiso para registrar pacientes.';
  }
  return 'No se pudo registrar el paciente. Inténtalo de nuevo.';
}

@Component({
  selector: 'cc-patient-form',
  imports: [FormField, Field, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './patient-form.css',
  template: `
    <div class="cc-stack" [class.cc-card]="!embedded()">
      @if (!embedded()) {
        <header class="cc-toolbar">
          <h1 class="cc-title">Agregar paciente</h1>
        </header>
      }
      <form class="cc-stack" novalidate data-testid="patient-form" (submit)="onSubmit($event)">
        <div class="grid">
          <cc-field label="Tipo de documento" inputId="pf-doctype" [required]="true" [error]="error(f.documentType)">
            <select id="pf-doctype" class="cc-input" [formField]="f.documentType">
              @for (t of documentTypes; track t) {
                <option [value]="t">{{ t }}</option>
              }
            </select>
          </cc-field>

          <cc-field
            label="Número de documento"
            inputId="pf-docnumber"
            [required]="true"
            [error]="error(f.documentNumber) ?? (duplicate() ? duplicateMessage : null)"
          >
            <input
              id="pf-docnumber"
              class="cc-input"
              inputmode="numeric"
              autocomplete="off"
              [formField]="f.documentNumber"
              [attr.aria-invalid]="!!error(f.documentNumber) || duplicate()"
              (input)="duplicate.set(false)"
            />
          </cc-field>

          <cc-field label="Nombres" inputId="pf-first" [required]="true" [error]="error(f.firstName)">
            <input id="pf-first" class="cc-input" autocomplete="off" [formField]="f.firstName" [attr.aria-invalid]="!!error(f.firstName)" />
          </cc-field>

          <cc-field label="Apellidos" inputId="pf-last" [required]="true" [error]="error(f.lastName)">
            <input id="pf-last" class="cc-input" autocomplete="off" [formField]="f.lastName" [attr.aria-invalid]="!!error(f.lastName)" />
          </cc-field>

          <cc-field label="Fecha de nacimiento" inputId="pf-birth" [error]="error(f.birthDate)">
            <input id="pf-birth" class="cc-input" type="date" [max]="today" [formField]="f.birthDate" [attr.aria-invalid]="!!error(f.birthDate)" />
          </cc-field>

          <cc-field label="Sexo" inputId="pf-sex">
            <select id="pf-sex" class="cc-input" [formField]="f.sex">
              @for (s of sexes; track s.value) {
                <option [value]="s.value">{{ s.label }}</option>
              }
            </select>
          </cc-field>
        </div>

        @if (formError()) {
          <p class="cc-alert cc-alert--error" role="alert" data-testid="form-error">{{ formError() }}</p>
        }

        <div class="cc-actions">
          <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="saving()">
            <cc-icon name="check" />
            {{ saving() ? 'Guardando…' : 'Guardar' }}
          </button>
          @if (!embedded()) {
            <button class="cc-btn cc-btn--ghost cc-hit" type="button" (click)="onCancel()">
              <cc-icon name="x" />
              Cancelar
            </button>
          }
        </div>
      </form>
    </div>
  `,
})
export class PatientForm {
  private readonly api = inject(ClinicalApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notice = inject(NoticeService);

  readonly embedded = input(false);
  readonly saved = output<number>();
  readonly cancelled = output<void>();

  protected readonly documentTypes = DOCUMENT_TYPES;
  protected readonly sexes = SEXES;
  protected readonly duplicateMessage = DUPLICATE_MESSAGE;
  protected readonly today = new Date().toISOString().slice(0, 10);

  protected readonly model = signal({
    documentType: 'CC' as string,
    documentNumber: '',
    firstName: '',
    lastName: '',
    birthDate: '',
    sex: '',
  });

  protected readonly f = form(this.model, (p) => {
    required(p.documentType, { message: 'Selecciona el tipo de documento.' });
    required(p.documentNumber, { message: 'Ingresa el número de documento.' });
    maxLength(p.documentNumber, 30, { message: 'Máximo 30 caracteres.' });
    required(p.firstName, { message: 'Ingresa los nombres.' });
    maxLength(p.firstName, 100, { message: 'Máximo 100 caracteres.' });
    required(p.lastName, { message: 'Ingresa los apellidos.' });
    maxLength(p.lastName, 100, { message: 'Máximo 100 caracteres.' });
    validate(p.birthDate, ({ value }) =>
      value() && value() > this.today ? { kind: 'future-date', message: 'La fecha no puede ser futura.' } : undefined,
    );
  });

  protected readonly saving = signal(false);
  protected readonly duplicate = signal(false);
  protected readonly formError = signal('');

  protected error(field: FieldTree<string>): string | null {
    const state = field();
    if (!state.touched()) return null;
    return state.errors()[0]?.message ?? null;
  }

  protected onCancel(): void {
    if (this.embedded()) {
      this.cancelled.emit();
      return;
    }
    void this.router.navigate(['..'], { relativeTo: this.route });
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void submit(this.f, async () => {
      this.formError.set('');
      this.duplicate.set(false);
      this.saving.set(true);
      try {
        const created = await new Promise<{ id: number }>((resolve, reject) =>
          this.api.createPatient(this.toBody()).subscribe({ next: resolve, error: reject }),
        );
        this.notice.show('Paciente registrado.', 'info');
        if (this.embedded()) {
          this.saved.emit(created.id);
        } else {
          await this.router.navigate(['..', created.id], { relativeTo: this.route });
        }
      } catch (error) {
        if (error instanceof HttpErrorResponse && error.status === 409) {
          this.duplicate.set(true);
        } else {
          this.formError.set(saveErrorMessage(error));
        }
      } finally {
        this.saving.set(false);
      }
    });
  }

  private toBody(): PacienteNuevo {
    const m = this.model();
    return {
      documentType: m.documentType,
      documentNumber: m.documentNumber.trim(),
      firstName: m.firstName.trim(),
      lastName: m.lastName.trim(),
      ...(m.birthDate ? { birthDate: m.birthDate } : {}),
      ...(m.sex ? { sex: m.sex } : {}),
    };
  }
}
