import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { NoticeService, ProfesionalTurno, SessionStore } from '@cardiocare/shared';
import { ShiftsApi } from '../data/shifts.api';
import { roleLabel } from '../shift-roles';

function assignErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Selecciona un profesional de la lista.';
    if (error.status === 403) return 'No tienes permiso para asignar profesionales.';
    if (error.status === 404) return 'El turno o el profesional no existe.';
    if (error.status === 409) return 'Ese profesional ya está asignado a este turno.';
  }
  return 'No se pudo asignar. Inténtalo de nuevo.';
}

/** Asignación de un profesional habilitado a un turno, con atajo para asignarse a uno mismo. */
@Component({
  selector: 'cc-shift-assign',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './shift-assign.css',
  template: `
    <form class="assign cc-cluster" novalidate (submit)="onSubmit($event)" [attr.aria-label]="'Asignar profesional al turno ' + shiftId()">
      <div class="cc-stack pick">
        <label class="cc-label" [for]="'assign-' + shiftId()">Profesional</label>
        <select
          class="cc-input"
          [id]="'assign-' + shiftId()"
          data-testid="shift-staff-select"
          [value]="selectedId()"
          (change)="onSelect($event)"
        >
          <option value="">Selecciona un profesional</option>
          @for (person of available(); track person.id) {
            <option [value]="person.id">{{ person.fullName }} · {{ roleLabel(person.roles) }}</option>
          }
        </select>
        @if (error()) {
          <p class="cc-alert cc-alert--error" role="alert">{{ error() }}</p>
        }
      </div>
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
  readonly staff = input<readonly ProfesionalTurno[]>([]);
  readonly assigned = output<void>();

  protected readonly roleLabel = roleLabel;
  protected readonly meId = computed(() => this.session.user()?.id ?? null);
  protected readonly selectedId = signal('');
  protected readonly saving = signal(false);
  protected readonly formError = signal('');
  protected readonly submitted = signal(false);

  protected readonly available = computed(() =>
    this.staff().filter((person) => !this.assignedIds().includes(person.id)),
  );

  protected error(): string | null {
    return this.submitted() && this.selectedId() === '' ? 'Selecciona un profesional de la lista.' : null;
  }

  protected onSelect(event: Event): void {
    this.selectedId.set((event.target as HTMLSelectElement).value);
    this.formError.set('');
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    const id = Number(this.selectedId());
    if (!Number.isInteger(id) || id <= 0) return;
    void this.run(id).then(() => {
      if (!this.formError()) {
        this.selectedId.set('');
        this.submitted.set(false);
      }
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
