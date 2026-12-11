import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { form, FormField, required, submit, validate } from '@angular/forms/signals';
import { Field, NoticeService, SessionStore } from '@cardiocare/shared';
import { ShiftsApi } from '../data/shifts.api';

function assignErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa el identificador del profesional.';
    if (error.status === 403) return 'No tienes permiso para asignar profesionales.';
    if (error.status === 404) return 'El turno o el profesional no existe.';
    if (error.status === 409) return 'Ese profesional ya está asignado a este turno.';
  }
  return 'No se pudo asignar. Inténtalo de nuevo.';
}

/**
 * Asignación de un profesional a un turno. El contrato no ofrece un listado de usuarios, así que se
 * asigna por identificador, con un atajo para asignarse a uno mismo.
 */
@Component({
  selector: 'cc-shift-assign',
  imports: [FormField, Field],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './shift-assign.css',
  template: `
    <form class="assign cc-cluster" novalidate (submit)="onSubmit($event)" [attr.aria-label]="'Asignar profesional al turno ' + shiftId()">
      <cc-field [label]="'Profesional (identificador)'" [inputId]="'assign-' + shiftId()" [error]="error()">
        <input
          class="cc-input"
          [id]="'assign-' + shiftId()"
          inputmode="numeric"
          autocomplete="off"
          [formField]="f.userId"
          [attr.aria-invalid]="!!error()"
        />
      </cc-field>
      <button class="cc-btn cc-hit" type="submit" [disabled]="saving()">Asignar</button>
      @if (meId() !== null && !assignedIds().includes(meId()!)) {
        <button class="cc-btn cc-hit" type="button" [disabled]="saving()" (click)="assignMe()">Asignarme</button>
      }
    </form>
    @if (formError()) {
      <p class="cc-alert cc-alert--error" role="alert" data-testid="assign-error">{{ formError() }}</p>
    }
  `,
})
export class ShiftAssign {
  private readonly api = inject(ShiftsApi);
  private readonly notice = inject(NoticeService);
  private readonly session = inject(SessionStore);

  readonly shiftId = input.required<number>();
  readonly assignedIds = input<readonly number[]>([]);
  readonly assigned = output<void>();

  protected readonly meId = computed(() => this.session.user()?.id ?? null);

  protected readonly model = signal({ userId: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.userId, { message: 'Ingresa el identificador del profesional.' });
    validate(p.userId, ({ value }) => {
      const v = value().trim();
      return v !== '' && !/^[1-9]\d*$/.test(v) ? { kind: 'id', message: 'Debe ser un número entero positivo.' } : undefined;
    });
  });

  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected error(): string | null {
    const state = this.f.userId();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void submit(this.f, async () => {
      await this.run(Number(this.model().userId.trim()));
      if (!this.formError()) this.f().reset({ userId: '' });
    });
  }

  protected async assignMe(): Promise<void> {
    const id = this.meId();
    if (id !== null) await this.run(id);
  }

  private async run(userId: number): Promise<void> {
    this.formError.set('');
    this.saving.set(true);
    try {
      await new Promise<void>((resolve, reject) => this.api.assign(this.shiftId(), userId).subscribe({ next: () => resolve(), error: reject }));
      this.notice.show('Profesional asignado.', 'info');
      this.assigned.emit();
    } catch (error) {
      this.formError.set(assignErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }
}
