import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FieldTree, form, FormField, maxLength, required, submit, validate } from '@angular/forms/signals';
import { Badge, Field, formatDateTime, NoticeService, PaginaTurnos, Paginator, SessionStore, State, Turno } from '@cardiocare/shared';
import { ShiftAssign } from '../components/shift-assign';
import { PAGE_SIZE, ShiftsApi, SHIFTS_URL } from '../data/shifts.api';

function createErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa los datos: el fin debe ser posterior al inicio.';
    if (error.status === 403) return 'No tienes permiso para crear turnos.';
  }
  return 'No se pudo crear el turno. Inténtalo de nuevo.';
}

/** Turnos y sus profesionales asignados (RF-06/RF-07). */
@Component({
  selector: 'cc-shift-list',
  imports: [FormField, Field, Badge, State, Paginator, ShiftAssign],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './shift-list.css',
  template: `
    <section class="cc-stack">
      <h1 class="cc-title">Turnos</h1>

      @if (canWrite()) {
        <form class="cc-card cc-stack" novalidate (submit)="onCreate($event)" aria-label="Nuevo turno">
          <h2 class="cc-title">Nuevo turno</h2>
          <div class="fields">
            <cc-field label="Nombre" inputId="shift-name" [required]="true" [error]="error(f.name)">
              <input id="shift-name" class="cc-input" autocomplete="off" [formField]="f.name" [attr.aria-invalid]="!!error(f.name)" />
            </cc-field>
            <cc-field label="Inicio" inputId="shift-start" [required]="true" [error]="error(f.startsAt)">
              <input id="shift-start" class="cc-input" type="datetime-local" [formField]="f.startsAt" [attr.aria-invalid]="!!error(f.startsAt)" />
            </cc-field>
            <cc-field label="Fin" inputId="shift-end" [required]="true" [error]="error(f.endsAt)">
              <input id="shift-end" class="cc-input" type="datetime-local" [formField]="f.endsAt" [attr.aria-invalid]="!!error(f.endsAt)" />
            </cc-field>
          </div>
          @if (createError()) {
            <p class="cc-alert cc-alert--error" role="alert" data-testid="shift-create-error">{{ createError() }}</p>
          }
          <div class="actions cc-cluster">
            <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="creating()">{{ creating() ? 'Guardando…' : 'Crear turno' }}</button>
          </div>
        </form>
      }

      @if (shifts.isLoading() && !shifts.hasValue()) {
        <cc-state kind="loading" message="Cargando turnos…" />
      } @else if (shifts.error()) {
        <cc-state kind="error" message="No se pudieron cargar los turnos." (retry)="shifts.reload()" />
      } @else if (shifts.hasValue()) {
        @let data = shifts.value();
        @if (data.content.length === 0) {
          <cc-state kind="empty" message="Aún no hay turnos registrados." />
        } @else {
          <ul class="shifts">
            @for (s of data.content; track s.id) {
              <li class="cc-card cc-stack" [attr.data-current]="isCurrent(s) ? 'true' : null">
                <div class="head cc-cluster">
                  <h2 class="cc-title">{{ s.name }}</h2>
                  @if (isCurrent(s)) {
                    <cc-badge tone="success">En curso</cc-badge>
                  }
                </div>
                <p class="cc-muted">{{ dateTime(s.startsAt) }} → {{ dateTime(s.endsAt) }}</p>
                <div>
                  <h3 class="label">Profesionales asignados</h3>
                  @if ((s.assignments ?? []).length === 0) {
                    <p class="cc-muted">Sin profesionales asignados.</p>
                  } @else {
                    <ul class="people cc-cluster">
                      @for (a of s.assignments; track a.userId) {
                        <li><cc-badge [tone]="a.userId === meId() ? 'info' : 'neutral'">Profesional #{{ a.userId }}{{ a.userId === meId() ? ' (tú)' : '' }}</cc-badge></li>
                      }
                    </ul>
                  }
                </div>
                @if (canWrite()) {
                  <cc-shift-assign [shiftId]="s.id" [assignedIds]="assignedIds(s)" (assigned)="shifts.reload()" />
                }
              </li>
            }
          </ul>
          <cc-paginator [page]="data.page" [size]="data.size" [total]="data.totalElements" [sizes]="sizes" (pageChange)="page.set($event)" />
        }
      }
    </section>
  `,
})
export class ShiftList {
  private readonly api = inject(ShiftsApi);
  private readonly notice = inject(NoticeService);
  private readonly session = inject(SessionStore);

  protected readonly sizes = [PAGE_SIZE];
  protected readonly dateTime = formatDateTime;
  protected readonly canWrite = computed(() => this.session.can({ permissions: ['shifts:write'] }));
  protected readonly meId = computed(() => this.session.user()?.id ?? null);

  protected readonly page = signal(0);
  protected readonly shifts = httpResource<PaginaTurnos>(() => ({ url: SHIFTS_URL, params: { page: this.page(), size: PAGE_SIZE } }));

  protected isCurrent(s: Turno): boolean {
    const now = Date.now();
    return new Date(s.startsAt).getTime() <= now && now < new Date(s.endsAt).getTime();
  }

  protected assignedIds(s: Turno): number[] {
    return (s.assignments ?? []).map((a) => a.userId);
  }

  protected readonly model = signal({ name: '', startsAt: '', endsAt: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'Escribe el nombre del turno.' });
    maxLength(p.name, 80, { message: 'Máximo 80 caracteres.' });
    validate(p.name, ({ value }) => (value().trim() === '' ? { kind: 'blank', message: 'Escribe el nombre del turno.' } : undefined));
    required(p.startsAt, { message: 'Indica el inicio del turno.' });
    required(p.endsAt, { message: 'Indica el fin del turno.' });
    validate(p.endsAt, ({ value, valueOf }) => {
      const start = valueOf(p.startsAt);
      return value() && start && new Date(value()).getTime() <= new Date(start).getTime()
        ? { kind: 'order', message: 'El fin debe ser posterior al inicio.' }
        : undefined;
    });
  });

  protected readonly creating = signal(false);
  protected readonly createError = signal('');

  protected error(field: FieldTree<string>): string | null {
    const state = field();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected onCreate(event: Event): void {
    event.preventDefault();
    void submit(this.f, async () => {
      this.createError.set('');
      this.creating.set(true);
      try {
        const m = this.model();
        await new Promise<void>((resolve, reject) =>
          this.api
            .createShift({ name: m.name.trim(), startsAt: new Date(m.startsAt).toISOString(), endsAt: new Date(m.endsAt).toISOString() })
            .subscribe({ next: () => resolve(), error: reject }),
        );
        this.notice.show('Turno creado.', 'info');
        this.f().reset({ name: '', startsAt: '', endsAt: '' });
        this.page.set(0);
        this.shifts.reload();
      } catch (error) {
        this.createError.set(createErrorMessage(error));
      } finally {
        this.creating.set(false);
      }
    });
  }
}
