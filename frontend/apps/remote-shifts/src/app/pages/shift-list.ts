import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FieldTree, form, FormField, maxLength, required, submit, validate } from '@angular/forms/signals';
import {
  Badge,
  type BadgeTone,
  Field,
  formatDateTime,
  Icon,
  NoticeService,
  PaginaTurnos,
  ProfesionalTurno,
  SessionStore,
  State,
  toDateTimeLocalValue,
  Turno,
  type AsignacionTurnoDetalle,
} from '@cardiocare/shared';
import { SHIFT_LIST_SIZE, SHIFT_STAFF_URL, ShiftsApi, SHIFTS_URL } from '../data/shifts.api';
import { roleLabel } from '../shift-roles';

type EditorMode = 'create' | 'edit';
type StatusFilter = 'all' | 'current' | 'scheduled' | 'finished';
type AssignmentFilter = 'all' | 'mine' | 'unassigned' | 'assigned';

function dayBound(isoDate: string, end: boolean): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  return end
    ? new Date(year, month - 1, day, 23, 59, 59, 999).getTime()
    : new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
}

function saveErrorMessage(error: unknown, editing: boolean): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa los datos: el fin debe ser posterior al inicio.';
    if (error.status === 403) return editing ? 'No tienes permiso para editar turnos.' : 'No tienes permiso para crear turnos.';
    if (error.status === 404) return 'El turno ya no existe.';
  }
  return editing ? 'No se pudo guardar el turno. Inténtalo de nuevo.' : 'No se pudo crear el turno. Inténtalo de nuevo.';
}

/** Turnos: tabla, alta/edición en modal y asignación de profesionales. */
@Component({
  selector: 'cc-shift-list',
  imports: [FormField, Field, Badge, State, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './shift-list.css',
  host: { '(document:keydown.escape)': 'closeOverlays()' },
  template: `
    <section class="cc-stack">
      <div class="cc-card cc-stack" data-testid="shift-board">
        <div class="cc-toolbar">
          <h2 class="cc-title">Turnos</h2>
          @if (canWrite()) {
            <button type="button" class="cc-btn cc-btn--primary cc-hit" data-testid="shift-add" (click)="openCreate()">
              <cc-icon name="plus" />
              Agregar turno
            </button>
          }
        </div>

        @if (shifts.isLoading() && !shifts.hasValue()) {
          <cc-state kind="loading" message="Cargando turnos…" />
        } @else if (shifts.error()) {
          <cc-state kind="error" message="No se pudieron cargar los turnos." (retry)="shifts.reload()" />
        } @else if (shifts.hasValue()) {
          <div class="cc-cluster">
            <button
              type="button"
              class="cc-btn cc-btn--ghost cc-hit"
              data-testid="shift-filter-toggle"
              [attr.aria-expanded]="filtersOpen()"
              aria-controls="shift-filter-panel"
              (click)="filtersOpen.set(!filtersOpen())"
            >
              <cc-icon name="filter" />
              Filtros
              @if (hasFilters()) {
                <span class="filter-active" aria-label="Filtros activos"></span>
              }
            </button>
            @if (hasFilters() && !filtersOpen()) {
              <button class="cc-btn cc-btn--ghost cc-hit" type="button" data-testid="shift-filter-clear" (click)="clearFilters()">
                <cc-icon name="x" />
                Limpiar
              </button>
            }
            <a class="cc-help-link" href="/documentacion#turnos">¿Cómo funcionan los turnos?</a>
          </div>
          @if (filtersOpen()) {
            <form
              id="shift-filter-panel"
              class="filters"
              role="search"
              data-testid="shift-filter"
              (submit)="$event.preventDefault()"
            >
              <div class="cc-stack">
                <label class="cc-label" for="shift-filter-name">Nombre</label>
                <input
                  id="shift-filter-name"
                  class="cc-input"
                  type="search"
                  autocomplete="off"
                  placeholder="Buscar turno"
                  [value]="query()"
                  (input)="onQuery($event)"
                />
              </div>
              <div class="cc-stack">
                <label class="cc-label" for="shift-filter-status">Estado</label>
                <select id="shift-filter-status" class="cc-input" [value]="statusFilter()" (change)="onStatus($event)">
                  <option value="all">Todos</option>
                  <option value="current">En curso</option>
                  <option value="scheduled">Programado</option>
                  <option value="finished">Finalizado</option>
                </select>
              </div>
              <div class="cc-stack">
                <label class="cc-label" for="shift-filter-assignment">Asignación</label>
                <select id="shift-filter-assignment" class="cc-input" [value]="assignmentFilter()" (change)="onAssignment($event)">
                  <option value="all">Todos</option>
                  <option value="mine">Asignados a mí</option>
                  <option value="unassigned">Sin profesionales</option>
                  <option value="assigned">Con profesionales</option>
                </select>
              </div>
              <div class="cc-stack">
                <label class="cc-label" for="shift-filter-from">Desde</label>
                <input id="shift-filter-from" class="cc-input" type="date" [value]="fromDate()" (change)="onFrom($event)" />
              </div>
              <div class="cc-stack">
                <label class="cc-label" for="shift-filter-to">Hasta</label>
                <input id="shift-filter-to" class="cc-input" type="date" [value]="toDate()" (change)="onTo($event)" />
              </div>
              @if (hasFilters()) {
                <button class="cc-btn cc-btn--ghost cc-hit filter-clear" type="button" data-testid="shift-filter-clear" (click)="clearFilters()">
                  <cc-icon name="x" />
                  Limpiar
                </button>
              }
            </form>
          }
          @let data = shifts.value();
          @if (data.content.length === 0) {
            <cc-state kind="empty" message="Aún no hay turnos registrados." />
          } @else if (visible().length === 0) {
            <cc-state kind="empty" message="Ningún turno coincide con el filtro." />
          } @else {
            <div class="cc-table-wrap">
              <table class="cc-table" data-testid="shift-list">
                <caption class="cc-visually-hidden">Lista de turnos</caption>
                <thead>
                  <tr>
                    <th scope="col">Turno</th>
                    <th scope="col">Inicio</th>
                    <th scope="col">Fin</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Profesionales</th>
                    <th scope="col">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  @for (s of visible(); track s.id) {
                    <tr [class.is-current]="isCurrent(s)">
                      <td data-label="Turno">
                        <span class="name-cell">{{ s.name }}</span>
                      </td>
                      <td data-label="Inicio">{{ dateTime(s.startsAt) }}</td>
                      <td data-label="Fin">{{ dateTime(s.endsAt) }}</td>
                      <td data-label="Estado">
                        <cc-badge [tone]="statusOf(s).tone">{{ statusOf(s).label }}</cc-badge>
                      </td>
                      <td data-label="Profesionales">{{ (s.assignments ?? []).length }}</td>
                      <td data-label="Acciones">
                        <span class="cc-cluster actions">
                          <button
                            type="button"
                            class="cc-btn cc-btn--secondary cc-hit"
                            [attr.aria-label]="'Ver ' + s.name"
                            (click)="openView(s)"
                          >
                            <cc-icon name="eye" />
                            Ver
                          </button>
                          @if (canWrite()) {
                            <button
                              type="button"
                              class="cc-btn cc-btn--ghost cc-hit"
                              [attr.aria-label]="'Editar ' + s.name"
                              (click)="openEdit(s)"
                            >
                              <cc-icon name="edit" />
                              Editar
                            </button>
                            <button
                              type="button"
                              class="cc-btn cc-btn--danger cc-hit"
                              [attr.aria-label]="'Eliminar ' + s.name"
                              (click)="openDelete(s)"
                            >
                              <cc-icon name="trash" />
                              Eliminar
                            </button>
                          }
                        </span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        }
      </div>
    </section>

    @if (editor(); as mode) {
      <div class="modal-backdrop" (click)="closeEditor()">
        <div
          class="modal cc-card cc-stack"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shift-form-title"
          data-testid="shift-form"
          (click)="$event.stopPropagation()"
        >
          <div class="toolbar">
            <h2 class="cc-title" id="shift-form-title">
              {{ mode === 'create' ? 'Agregar turno' : 'Editar turno' }}
            </h2>
            <button type="button" class="cc-btn cc-btn--ghost cc-btn--icon cc-hit" (click)="closeEditor()" aria-label="Cerrar">
              <cc-icon name="x" />
            </button>
          </div>
          <form
            id="shift-editor-form"
            class="cc-stack"
            novalidate
            (submit)="onSave($event)"
            [attr.aria-label]="mode === 'create' ? 'Agregar turno' : 'Editar turno'"
          >
            <cc-field label="Nombre" inputId="shift-name" [required]="true" [error]="error(f.name)">
              <input id="shift-name" class="cc-input" autocomplete="off" [formField]="f.name" [attr.aria-invalid]="!!error(f.name)" />
            </cc-field>
            <cc-field label="Inicio" inputId="shift-start" [required]="true" [error]="error(f.startsAt)">
              <input id="shift-start" class="cc-input" type="datetime-local" [formField]="f.startsAt" [attr.aria-invalid]="!!error(f.startsAt)" />
            </cc-field>
            <cc-field label="Fin" inputId="shift-end" [required]="true" [error]="error(f.endsAt)">
              <input id="shift-end" class="cc-input" type="datetime-local" [formField]="f.endsAt" [attr.aria-invalid]="!!error(f.endsAt)" />
            </cc-field>
            <div class="cc-stack staff-editor">
              <h3 class="cc-title">Profesionales</h3>
              @if (editorPeople().length === 0) {
                <p class="cc-muted">Nadie asignado todavía.</p>
              } @else {
                <ul class="people">
                  @for (person of editorPeople(); track person.id) {
                    <li>
                      <span class="person-chip">
                        <span>{{ person.fullName }}{{ person.id === meId() ? ' (tú)' : '' }}</span>
                        <button
                          type="button"
                          class="person-chip__remove cc-hit"
                          [attr.aria-label]="'Quitar a ' + person.fullName"
                          [disabled]="saving()"
                          (click)="removeStaff(person.id)"
                        >
                          <cc-icon name="x" />
                        </button>
                      </span>
                    </li>
                  }
                </ul>
              }
              <div class="cc-stack pick">
                <label class="cc-label" for="shift-create-staff">Profesional</label>
                <select id="shift-create-staff" class="cc-input" data-testid="shift-staff-select" [value]="draftStaffId()" (change)="onDraftStaff($event)">
                  <option value="">Selecciona un profesional</option>
                  @for (person of draftAvailable(); track person.id) {
                    <option [value]="person.id">{{ person.fullName }} · {{ roleLabel(person.roles) }}</option>
                  }
                </select>
              </div>
              <div class="cc-cluster">
                <button class="cc-btn cc-hit" type="button" (click)="addDraftStaff()">Agregar al turno</button>
                @if (meId() !== null && !pendingIds().includes(meId()!)) {
                  <button class="cc-btn cc-hit" type="button" (click)="addMeToDraft()">Asignarme</button>
                }
              </div>
            </div>
            @if (saveError()) {
              <p class="cc-alert cc-alert--error" role="alert" data-testid="shift-save-error">{{ saveError() }}</p>
            }
          </form>
          <button
            class="cc-btn cc-btn--primary cc-hit"
            type="submit"
            form="shift-editor-form"
            data-testid="shift-save"
            [disabled]="saving()"
          >
            <cc-icon [name]="mode === 'create' ? 'plus' : 'check'" />
            {{ saving() ? 'Guardando…' : mode === 'create' ? 'Crear' : 'Guardar' }}
          </button>
        </div>
      </div>
    }

    @if (viewing(); as row) {
      <div class="modal-backdrop" (click)="closeView()">
        <div
          class="modal modal--view cc-card cc-stack"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shift-view-title"
          data-testid="shift-view"
          (click)="$event.stopPropagation()"
        >
          <div class="toolbar">
            <h2 class="cc-title" id="shift-view-title">{{ row.name }}</h2>
            <button type="button" class="cc-btn cc-btn--ghost cc-btn--icon cc-hit" (click)="closeView()" aria-label="Cerrar">
              <cc-icon name="x" />
            </button>
          </div>

          <section class="view-block" aria-label="Horario del turno">
            <dl class="summary">
              <div class="summary__item">
                <dt>Inicio</dt>
                <dd>{{ dateTime(row.startsAt) }}</dd>
              </div>
              <div class="summary__item">
                <dt>Fin</dt>
                <dd>{{ dateTime(row.endsAt) }}</dd>
              </div>
              <div class="summary__item">
                <dt>Estado</dt>
                <dd>
                  <cc-badge [tone]="statusOf(row).tone">{{ statusOf(row).label }}</cc-badge>
                </dd>
              </div>
            </dl>
          </section>

          <section class="view-block staff-block" aria-labelledby="shift-staff-title">
            <div class="staff-head">
              <h3 class="cc-title" id="shift-staff-title">Profesionales asignados</h3>
              @if ((row.assignments ?? []).length > 0) {
                <p class="cc-muted staff-hint">Pulsa un nombre para ver su ficha.</p>
              }
            </div>

            @if ((row.assignments ?? []).length === 0) {
              <p class="cc-muted">Sin profesionales asignados.</p>
            } @else {
              <ul class="people">
                @for (a of row.assignments; track a.userId) {
                  <li>
                    <button
                      type="button"
                      class="person-tag cc-hit"
                      [class.is-me]="a.userId === meId()"
                      [class.is-open]="selectedPersonId() === a.userId"
                      [attr.aria-pressed]="selectedPersonId() === a.userId"
                      [attr.aria-label]="'Ver datos de ' + personName(a)"
                      (click)="selectPerson(a.userId)"
                    >
                      {{ personName(a) }}{{ a.userId === meId() ? ' (tú)' : '' }}
                    </button>
                  </li>
                }
              </ul>
            }

            @if (selectedAssignment(); as person) {
              <article class="person-card" data-testid="shift-person">
                <header class="person-card__head">
                  <h4 class="person-card__name">{{ personName(person) }}</h4>
                  @if (person.userId === meId()) {
                    <cc-badge tone="info">Sesión actual</cc-badge>
                  }
                </header>
                <dl class="person-card__facts">
                  <div>
                    <dt>Usuario</dt>
                    <dd>{{ person.username || 'Sin información disponible' }}</dd>
                  </div>
                  <div>
                    <dt>Rol</dt>
                    <dd>{{ roleLabel(person.roles) }}</dd>
                  </div>
                </dl>
                <p class="person-card__coverage">{{ coverageOf(row, person) }}</p>
              </article>
            }
          </section>
        </div>
      </div>
    }

    @if (deleting(); as row) {
      <div class="modal-backdrop" (click)="closeDelete()">
        <div
          class="modal cc-card cc-stack"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shift-delete-title"
          data-testid="shift-delete"
          (click)="$event.stopPropagation()"
        >
          <h2 class="cc-title" id="shift-delete-title">Eliminar turno</h2>
          <p class="cc-prose">Se eliminará {{ row.name }} y sus asignaciones.</p>
          <div class="cc-cluster">
            <button type="button" class="cc-btn cc-btn--ghost cc-hit" (click)="closeDelete()">Cancelar</button>
            <button type="button" class="cc-btn cc-btn--danger cc-hit" [disabled]="saving()" (click)="confirmDelete()">
              <cc-icon name="trash" />
              Eliminar
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ShiftList {
  private readonly api = inject(ShiftsApi);
  private readonly notice = inject(NoticeService);
  private readonly session = inject(SessionStore);

  protected readonly dateTime = formatDateTime;
  protected readonly canWrite = computed(() => this.session.can({ permissions: ['shifts:write'] }));
  protected readonly meId = computed(() => this.session.user()?.id ?? null);

  protected readonly filtersOpen = signal(false);
  protected readonly query = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly assignmentFilter = signal<AssignmentFilter>('all');
  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  protected readonly shifts = httpResource<PaginaTurnos>(() => ({ url: SHIFTS_URL, params: { page: 0, size: SHIFT_LIST_SIZE } }));
  protected readonly staff = httpResource<ProfesionalTurno[]>(() => ({ url: SHIFT_STAFF_URL }));
  protected readonly roleLabel = roleLabel;
  protected readonly pendingIds = signal<number[]>([]);
  protected readonly baselineIds = signal<number[]>([]);
  protected readonly draftStaffId = signal('');
  protected readonly selectedPersonId = signal<number | null>(null);

  protected readonly staffList = computed(() => (this.staff.hasValue() ? this.staff.value() : []));

  protected readonly hasFilters = computed(
    () =>
      this.query().trim() !== '' ||
      this.statusFilter() !== 'all' ||
      this.assignmentFilter() !== 'all' ||
      this.fromDate() !== '' ||
      this.toDate() !== '',
  );

  protected readonly visible = computed(() => {
    if (!this.shifts.hasValue()) return [];
    return this.shifts.value().content.filter((shift) => this.matches(shift));
  });

  protected readonly editor = signal<EditorMode | null>(null);
  protected readonly editingId = signal<number | null>(null);
  protected readonly viewingId = signal<number | null>(null);
  protected readonly deleting = signal<Turno | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');

  protected readonly viewing = computed(() => {
    const id = this.viewingId();
    if (id === null || !this.shifts.hasValue()) return null;
    return this.shifts.value().content.find((shift) => shift.id === id) ?? null;
  });

  protected readonly editingShift = computed(() => {
    const id = this.editingId();
    if (id === null || !this.shifts.hasValue()) return null;
    return this.shifts.value().content.find((shift) => shift.id === id) ?? null;
  });

  protected readonly editorPeople = computed(() =>
    this.pendingIds().map((id) => {
      const fromStaff = this.staffList().find((person) => person.id === id);
      if (fromStaff) return { id, fullName: fromStaff.fullName };
      const fromShift = this.editingShift()?.assignments?.find((assignment) => assignment.userId === id);
      return { id, fullName: fromShift ? this.personName(fromShift) : `Profesional ${id}` };
    }),
  );

  protected readonly draftAvailable = computed(() =>
    this.staffList().filter((person) => !this.pendingIds().includes(person.id)),
  );

  protected readonly selectedAssignment = computed(() => {
    const id = this.selectedPersonId();
    const row = this.viewing();
    if (id === null || !row) return null;
    return (row.assignments ?? []).find((assignment) => assignment.userId === id) ?? null;
  });

  protected isCurrent(s: Turno): boolean {
    const now = Date.now();
    return new Date(s.startsAt).getTime() <= now && now < new Date(s.endsAt).getTime();
  }

  protected statusOf(s: Turno): { label: string; tone: BadgeTone } {
    const now = Date.now();
    if (this.isCurrent(s)) return { label: 'En curso', tone: 'success' };
    if (new Date(s.startsAt).getTime() > now) return { label: 'Programado', tone: 'info' };
    return { label: 'Finalizado', tone: 'neutral' };
  }

  protected assignedIds(s: Turno): number[] {
    return (s.assignments ?? []).map((a) => a.userId);
  }

  protected personName(assignment: AsignacionTurnoDetalle): string {
    return assignment.fullName?.trim() || 'Profesional no disponible';
  }

  protected coverageOf(shift: Turno, person: AsignacionTurnoDetalle): string {
    const status = this.statusOf(shift).label.toLowerCase();
    if (person.userId === this.meId()) {
      return `Tú cubres este turno (${status}).`;
    }
    return `Cubre este turno (${status}).`;
  }

  protected selectPerson(userId: number): void {
    this.selectedPersonId.set(this.selectedPersonId() === userId ? null : userId);
  }

  protected onDraftStaff(event: Event): void {
    this.draftStaffId.set((event.target as HTMLSelectElement).value);
  }

  protected addDraftStaff(): void {
    const id = Number(this.draftStaffId());
    if (!Number.isInteger(id) || id <= 0 || this.pendingIds().includes(id)) return;
    this.pendingIds.update((ids) => [...ids, id]);
    this.draftStaffId.set('');
  }

  protected addMeToDraft(): void {
    const id = this.meId();
    if (id === null || this.pendingIds().includes(id)) return;
    this.pendingIds.update((ids) => [...ids, id]);
  }

  protected removeStaff(userId: number): void {
    this.pendingIds.update((ids) => ids.filter((id) => id !== userId));
  }

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected onStatus(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value as StatusFilter);
  }

  protected onAssignment(event: Event): void {
    this.assignmentFilter.set((event.target as HTMLSelectElement).value as AssignmentFilter);
  }

  protected onFrom(event: Event): void {
    this.fromDate.set((event.target as HTMLInputElement).value);
  }

  protected onTo(event: Event): void {
    this.toDate.set((event.target as HTMLInputElement).value);
  }

  protected clearFilters(): void {
    this.query.set('');
    this.statusFilter.set('all');
    this.assignmentFilter.set('all');
    this.fromDate.set('');
    this.toDate.set('');
  }

  private matches(shift: Turno): boolean {
    const name = this.query().trim().toLowerCase();
    if (name && !shift.name.toLowerCase().includes(name)) return false;

    const status = this.statusFilter();
    if (status === 'current' && !this.isCurrent(shift)) return false;
    if (status === 'scheduled' && new Date(shift.startsAt).getTime() <= Date.now()) return false;
    if (status === 'finished' && new Date(shift.endsAt).getTime() > Date.now()) return false;

    const assigned = this.assignedIds(shift);
    const assignment = this.assignmentFilter();
    const me = this.meId();
    if (assignment === 'mine' && (me === null || !assigned.includes(me))) return false;
    if (assignment === 'unassigned' && assigned.length > 0) return false;
    if (assignment === 'assigned' && assigned.length === 0) return false;

    const start = new Date(shift.startsAt).getTime();
    const end = new Date(shift.endsAt).getTime();
    if (this.fromDate() && end < dayBound(this.fromDate(), false)) return false;
    if (this.toDate() && start > dayBound(this.toDate(), true)) return false;
    return true;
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

  protected error(field: FieldTree<string>): string | null {
    const state = field();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected openCreate(): void {
    this.saveError.set('');
    this.editingId.set(null);
    this.f().reset({ name: '', startsAt: '', endsAt: '' });
    this.pendingIds.set([]);
    this.baselineIds.set([]);
    this.draftStaffId.set('');
    this.editor.set('create');
  }

  protected openEdit(shift: Turno): void {
    this.saveError.set('');
    this.editingId.set(shift.id);
    const assigned = this.assignedIds(shift);
    this.pendingIds.set(assigned);
    this.baselineIds.set(assigned);
    this.draftStaffId.set('');
    this.f().reset({
      name: shift.name,
      startsAt: toDateTimeLocalValue(new Date(shift.startsAt)),
      endsAt: toDateTimeLocalValue(new Date(shift.endsAt)),
    });
    this.editor.set('edit');
  }

  protected closeEditor(): void {
    this.editor.set(null);
    this.editingId.set(null);
    this.pendingIds.set([]);
    this.baselineIds.set([]);
    this.draftStaffId.set('');
    this.saveError.set('');
  }

  protected openView(shift: Turno): void {
    this.selectedPersonId.set(null);
    this.viewingId.set(shift.id);
  }

  protected closeView(): void {
    this.viewingId.set(null);
    this.selectedPersonId.set(null);
  }

  protected openDelete(shift: Turno): void {
    this.deleting.set(shift);
  }

  protected closeDelete(): void {
    this.deleting.set(null);
  }

  protected closeOverlays(): void {
    this.closeEditor();
    this.closeView();
    this.closeDelete();
  }

  protected onSave(event: Event): void {
    event.preventDefault();
    const mode = this.editor();
    if (!mode) return;
    void submit(this.f, async () => {
      this.saveError.set('');
      this.saving.set(true);
      try {
        const m = this.model();
        const body = {
          name: m.name.trim(),
          startsAt: new Date(m.startsAt).toISOString(),
          endsAt: new Date(m.endsAt).toISOString(),
        };
        if (mode === 'create') {
          const created = await new Promise<Turno>((resolve, reject) =>
            this.api.createShift(body).subscribe({ next: resolve, error: reject }),
          );
          for (const userId of this.pendingIds()) {
            await new Promise<void>((resolve, reject) =>
              this.api.assign(created.id, userId).subscribe({ next: () => resolve(), error: reject }),
            );
          }
          this.notice.show('Turno creado.', 'info');
        } else {
          const id = this.editingId();
          if (id === null) return;
          await new Promise<void>((resolve, reject) =>
            this.api.updateShift(id, body).subscribe({ next: () => resolve(), error: reject }),
          );
          const nextIds = this.pendingIds();
          const previousIds = this.baselineIds();
          for (const userId of previousIds.filter((value) => !nextIds.includes(value))) {
            await new Promise<void>((resolve, reject) =>
              this.api.unassign(id, userId).subscribe({ next: () => resolve(), error: reject }),
            );
          }
          for (const userId of nextIds.filter((value) => !previousIds.includes(value))) {
            await new Promise<void>((resolve, reject) =>
              this.api.assign(id, userId).subscribe({ next: () => resolve(), error: reject }),
            );
          }
          this.notice.show('Turno actualizado.', 'info');
        }
        this.closeEditor();
        this.shifts.reload();
      } catch (error) {
        this.saveError.set(saveErrorMessage(error, mode === 'edit'));
      } finally {
        this.saving.set(false);
      }
    });
  }

  protected confirmDelete(): void {
    const row = this.deleting();
    if (!row) return;
    this.saving.set(true);
    this.api.deleteShift(row.id).subscribe({
      next: () => {
        this.notice.show('Turno eliminado.', 'info');
        this.closeDelete();
        this.saving.set(false);
        if (this.viewingId() === row.id) this.closeView();
        this.shifts.reload();
      },
      error: () => {
        this.notice.show('No se pudo eliminar el turno.', 'error');
        this.saving.set(false);
      },
    });
  }
}
