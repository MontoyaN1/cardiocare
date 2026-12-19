import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FieldTree, form, FormField, maxLength, required, submit, validate } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import {
  Badge,
  BadgeTone,
  EstadoTarea,
  Field,
  formatDateTime,
  Icon,
  ListScroll,
  NoticeService,
  PaginaTareas,
  roleLabel,
  SessionStore,
  State,
  Tarea,
  TaskGuidance,
  toDateTimeLocalValue,
} from '@cardiocare/shared';
import { CareApi, isOverdue, NEXT_STATUS, TASK_PAGE_MAX, TASK_PAGE_SIZE, TASK_PAGE_STEP, TASKS_URL } from '../data/care.api';
import { CareModal } from './care-modal';
import { ConfirmDialog } from './confirm-dialog';

const STATUS: Record<EstadoTarea, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pendiente', tone: 'warning' },
  IN_PROGRESS: { label: 'En curso', tone: 'info' },
  COMPLETED: { label: 'Completada', tone: 'success' },
};

const GUIDE_MAX = 4000;
const EMPTY_TASK = { title: '', description: '', instructions: '', precautions: '', relevantInfo: '', dueDate: '' };

const TRANSITION_ERROR = 'La transición de estado no está permitida desde el estado actual de la actividad.';

function transitionErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return TRANSITION_ERROR;
    if (error.status === 403) return 'No tienes permiso para actualizar actividades.';
    if (error.status === 404) return 'La actividad ya no existe.';
  }
  return 'No se pudo actualizar la actividad. Inténtalo de nuevo.';
}

function saveErrorMessage(error: unknown, editing: boolean): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa los datos de la actividad.';
    if (error.status === 403) return editing ? 'No tienes permiso para editar actividades.' : 'No tienes permiso para crear actividades.';
    if (error.status === 404) return editing ? 'La actividad ya no existe.' : 'El episodio ya no existe.';
    if (error.status === 409) return 'El episodio está cerrado: no se modifican actividades.';
  }
  return editing ? 'No se pudo guardar la actividad. Inténtalo de nuevo.' : 'No se pudo crear la actividad. Inténtalo de nuevo.';
}

function deleteErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 403) return 'No tienes permiso para eliminar actividades.';
    if (error.status === 404) return 'La actividad ya no existe.';
    if (error.status === 409) return 'El episodio está cerrado: no se eliminan actividades.';
  }
  return 'No se pudo eliminar la actividad. Inténtalo de nuevo.';
}

/**
 * Actividades asistenciales. Con `episodeId` lista, crea, edita y elimina las de ese episodio; sin él
 * muestra las de todos los episodios (vista de seguimiento, con enlace al episodio).
 */
@Component({
  selector: 'cc-task-panel',
  imports: [FormField, Field, Badge, State, ListScroll, RouterLink, TaskGuidance, Icon, CareModal, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './section.css',
  template: `
    <section class="cc-stack" [attr.aria-labelledby]="showTitle() ? 'tasks-title' : null" [attr.aria-label]="showTitle() ? null : 'Actividades'">
      <div class="cc-toolbar">
        @if (showTitle()) {
          <h2 id="tasks-title" class="cc-title">Actividades</h2>
        } @else {
          <h3 class="cc-title">Actividades del episodio</h3>
        }
        @if (canManage()) {
          <button type="button" class="cc-btn cc-btn--primary cc-hit" data-testid="task-add" (click)="openCreate()">
            <cc-icon name="plus" />
            Crear actividad
          </button>
        }
      </div>
      @if (closed()) {
        <p class="cc-muted">El episodio está cerrado: no se crean ni modifican actividades.</p>
      }

      <div class="filters cc-cluster" role="group" aria-label="Filtros de actividades">
        <div class="cc-stack">
          <label class="cc-label" for="task-status">Estado</label>
          <select id="task-status" class="cc-input" (change)="setStatus($event)">
            <option value="" [selected]="status() === ''">Todos</option>
            @for (s of statuses; track s) {
              <option [value]="s" [selected]="status() === s">{{ label(s) }}</option>
            }
          </select>
        </div>
        <label class="check">
          <input type="checkbox" [checked]="overdueOnly()" (change)="setOverdue($event)" />
          Solo vencidas
        </label>
      </div>

      @if (rowError()) {
        <p class="cc-alert cc-alert--error" role="alert" data-testid="task-row-error">{{ rowError() }}</p>
      }

      @if (tasks.isLoading() && !tasks.hasValue()) {
        <cc-state kind="loading" message="Cargando actividades…" />
      } @else if (tasks.error()) {
        <cc-state kind="error" message="No se pudieron cargar las actividades." (retry)="tasks.reload()" />
      } @else if (tasks.hasValue()) {
        @let data = tasks.value();
        @if (data.content.length === 0) {
          <cc-state kind="empty" [message]="filtered() ? 'Ninguna actividad coincide con los filtros.' : 'Aún no hay actividades.'" />
        } @else {
          <cc-list-scroll
            label="Lista de actividades"
            [loaded]="data.content.length"
            [total]="data.totalElements"
            [loadingMore]="tasks.isLoading()"
            (loadMore)="loadMore()"
          >
            <table class="cc-table" data-testid="tasks-table">
              <caption class="cc-visually-hidden">
                Actividades asistenciales
              </caption>
              <thead>
                <tr>
                  <th scope="col">Actividad</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Fecha límite</th>
                  <th scope="col">Responsable</th>
                  @if (episodeId() === null) {
                    <th scope="col">Episodio</th>
                  }
                  <th scope="col">Avance</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (t of data.content; track t.id) {
                  <tr [attr.data-overdue]="overdue(t) ? 'true' : null">
                    <td data-label="Actividad"><strong>{{ t.title }}</strong></td>
                    <td data-label="Estado"><cc-badge [tone]="info(t.status).tone">{{ info(t.status).label }}</cc-badge></td>
                    <td data-label="Fecha límite">
                      <span class="overdue-cell">
                        {{ dateTime(t.dueDate) }}
                        @if (overdue(t)) {
                          <cc-badge tone="danger">Vencida</cc-badge>
                        }
                      </span>
                    </td>
                    <td data-label="Responsable" data-testid="task-assignee">
                      <span class="assignee">
                        {{ t.assigneeName || (t.assigneeId ? 'Profesional no disponible' : 'Sin asignar') }}
                        @if (t.assigneeRoles?.length) {
                          <cc-badge tone="neutral">{{ role(t.assigneeRoles) }}</cc-badge>
                        }
                      </span>
                    </td>
                    @if (episodeId() === null) {
                      <td data-label="Episodio"><a [routerLink]="['..', 'episodes', t.episodeId]">Episodio #{{ t.episodeId }}</a></td>
                    }
                    <td data-label="Avance">
                      @if (canWrite() && !closed() && next(t); as step) {
                        <button class="cc-btn cc-hit" type="button" [disabled]="busyId() === t.id" (click)="advance(t)">
                          {{ step.action }}
                        </button>
                      }
                    </td>
                    <td data-label="Acciones">
                      <span class="row-actions">
                        <button
                          type="button"
                          class="cc-btn cc-btn--ghost cc-btn--icon cc-hit"
                          title="Ver"
                          [attr.aria-label]="'Ver ' + t.title"
                          data-testid="task-view"
                          (click)="viewing.set(t)"
                        >
                          <cc-icon name="eye" />
                        </button>
                        @if (canManage()) {
                          <button
                            type="button"
                            class="cc-btn cc-btn--ghost cc-btn--icon cc-hit"
                            title="Editar"
                            [attr.aria-label]="'Editar ' + t.title"
                            data-testid="task-edit"
                            (click)="openEdit(t)"
                          >
                            <cc-icon name="edit" />
                          </button>
                          <button
                            type="button"
                            class="cc-btn cc-btn--ghost cc-btn--icon cc-hit danger"
                            title="Eliminar"
                            [attr.aria-label]="'Eliminar ' + t.title"
                            data-testid="task-delete"
                            (click)="openDelete(t)"
                          >
                            <cc-icon name="trash" />
                          </button>
                        }
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </cc-list-scroll>
        }
      }
    </section>

    @if (formMode(); as mode) {
      <cc-care-modal [heading]="mode === 'edit' ? 'Editar actividad' : 'Crear actividad'" [wide]="true" testId="task-form-modal" (closed)="closeForm()">
        <form class="cc-stack" novalidate (submit)="onSubmit($event)" [attr.aria-label]="mode === 'edit' ? 'Editar actividad' : 'Nueva actividad'">
          <div class="fields">
            <cc-field label="Título" inputId="task-title" [required]="true" [error]="error(f.title)">
              <input id="task-title" class="cc-input" autocomplete="off" [formField]="f.title" [attr.aria-invalid]="!!error(f.title)" />
            </cc-field>
            <cc-field label="Fecha límite" inputId="task-due" [error]="error(f.dueDate)">
              <input id="task-due" class="cc-input" type="datetime-local" [formField]="f.dueDate" [attr.aria-invalid]="!!error(f.dueDate)" />
            </cc-field>
          </div>
          <cc-field label="Resumen" inputId="task-desc">
            <textarea id="task-desc" class="cc-input" rows="2" [formField]="f.description" placeholder="Objetivo breve de la actividad"></textarea>
          </cc-field>
          <div class="guide-fields">
            <cc-field label="Qué hacer y cómo" inputId="task-instructions" [error]="error(f.instructions)">
              <textarea
                id="task-instructions"
                class="cc-input"
                rows="5"
                [formField]="f.instructions"
                placeholder="Pasos a seguir, uno por línea"
                [attr.aria-invalid]="!!error(f.instructions)"
              ></textarea>
            </cc-field>
            <cc-field label="Qué no hacer / precauciones" inputId="task-precautions" [error]="error(f.precautions)">
              <textarea
                id="task-precautions"
                class="cc-input"
                rows="5"
                [formField]="f.precautions"
                placeholder="Errores a evitar y señales para detenerse y avisar"
                [attr.aria-invalid]="!!error(f.precautions)"
              ></textarea>
            </cc-field>
          </div>
          <cc-field label="Información relevante" inputId="task-info" [error]="error(f.relevantInfo)">
            <textarea
              id="task-info"
              class="cc-input"
              rows="3"
              [formField]="f.relevantInfo"
              placeholder="Contexto, materiales, dónde registrar, con quién coordinar"
              [attr.aria-invalid]="!!error(f.relevantInfo)"
            ></textarea>
          </cc-field>
          @if (formError()) {
            <p class="cc-alert cc-alert--error" role="alert" data-testid="task-create-error">{{ formError() }}</p>
          }
          <div class="cc-actions">
            <button type="button" class="cc-btn cc-btn--ghost cc-hit" (click)="closeForm()">Cancelar</button>
            <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="saving()">
              {{ saving() ? 'Guardando…' : mode === 'edit' ? 'Guardar cambios' : 'Crear actividad' }}
            </button>
          </div>
        </form>
      </cc-care-modal>
    }

    @if (viewing(); as t) {
      <cc-care-modal [heading]="t.title" [wide]="true" testId="task-view-modal" (closed)="viewing.set(null)">
        <dl class="summary">
          <div class="summary__item">
            <dt>Estado</dt>
            <dd>{{ info(t.status).label }}{{ overdue(t) ? ' · Vencida' : '' }}</dd>
          </div>
          <div class="summary__item">
            <dt>Fecha límite</dt>
            <dd>{{ dateTime(t.dueDate) }}</dd>
          </div>
          <div class="summary__item">
            <dt>Responsable</dt>
            <dd>{{ t.assigneeName || (t.assigneeId ? 'Profesional no disponible' : 'Sin asignar') }}</dd>
          </div>
          <div class="summary__item">
            <dt>Rol</dt>
            <dd>{{ role(t.assigneeRoles) }}</dd>
          </div>
        </dl>
        <cc-task-guidance [task]="t" />
        @if (canManage()) {
          <div class="cc-actions">
            <button type="button" class="cc-btn cc-btn--secondary cc-hit" (click)="openEdit(t)">
              <cc-icon name="edit" />
              Editar
            </button>
            <button type="button" class="cc-btn cc-btn--danger cc-hit" (click)="openDelete(t)">
              <cc-icon name="trash" />
              Eliminar
            </button>
          </div>
        }
      </cc-care-modal>
    }

    @if (deleting(); as t) {
      <cc-confirm-dialog
        heading="¿Eliminar esta actividad?"
        message="Esta acción es irreversible. Queda registrada en la auditoría."
        actionLabel="Eliminar"
        testId="task-delete-confirm"
        [busy]="deleteBusy()"
        [error]="deleteError()"
        (confirmed)="remove(t)"
        (cancelled)="deleting.set(null)"
      />
    }
  `,
})
export class TaskPanel {
  private readonly api = inject(CareApi);
  private readonly notice = inject(NoticeService);
  private readonly session = inject(SessionStore);

  readonly episodeId = input<number | null>(null);
  readonly closed = input(false);
  readonly showTitle = input(true);

  protected readonly statuses: EstadoTarea[] = ['PENDING', 'IN_PROGRESS', 'COMPLETED'];
  protected readonly dateTime = formatDateTime;
  protected readonly role = roleLabel;
  protected readonly canWrite = computed(() => this.session.can({ permissions: ['tasks:write'] }));
  /** Crear, editar y eliminar solo dentro de un episodio activo. */
  protected readonly canManage = computed(() => this.episodeId() !== null && this.canWrite() && !this.closed());

  protected readonly status = signal<EstadoTarea | ''>('');
  protected readonly overdueOnly = signal(false);
  protected readonly size = signal(TASK_PAGE_SIZE);
  protected readonly filtered = computed(() => this.status() !== '' || this.overdueOnly());

  protected readonly tasks = httpResource<PaginaTareas>(() => ({
    url: TASKS_URL,
    params: {
      page: 0,
      size: this.size(),
      ...(this.episodeId() !== null ? { episodeId: this.episodeId() as number } : {}),
      ...(this.status() ? { status: this.status() } : {}),
      ...(this.overdueOnly() ? { overdue: true } : {}),
    },
  }));

  protected readonly busyId = signal<number | null>(null);
  protected readonly rowError = signal('');

  protected readonly viewing = signal<Tarea | null>(null);
  protected readonly formMode = signal<'create' | 'edit' | null>(null);
  private readonly editing = signal<Tarea | null>(null);

  protected readonly deleting = signal<Tarea | null>(null);
  protected readonly deleteBusy = signal(false);
  protected readonly deleteError = signal('');

  protected label(s: EstadoTarea): string {
    return STATUS[s].label;
  }
  protected info(s: EstadoTarea) {
    return STATUS[s] ?? { label: s, tone: 'neutral' as const };
  }
  protected next(t: Tarea) {
    return NEXT_STATUS[t.status];
  }
  protected overdue(t: Tarea): boolean {
    return isOverdue(t);
  }

  protected setStatus(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as EstadoTarea | '');
    this.size.set(TASK_PAGE_SIZE);
  }

  protected setOverdue(event: Event): void {
    this.overdueOnly.set((event.target as HTMLInputElement).checked);
    this.size.set(TASK_PAGE_SIZE);
  }

  protected loadMore(): void {
    if (this.size() >= TASK_PAGE_MAX) return;
    this.size.update((n) => Math.min(TASK_PAGE_MAX, n + TASK_PAGE_STEP));
  }

  protected async advance(task: Tarea): Promise<void> {
    const step = NEXT_STATUS[task.status];
    if (!step) return;
    this.rowError.set('');
    this.busyId.set(task.id);
    try {
      await new Promise<void>((resolve, reject) =>
        this.api.changeTaskStatus(task.id, step.next).subscribe({ next: () => resolve(), error: reject }),
      );
      this.notice.show('Actividad actualizada.', 'info');
    } catch (error) {
      this.rowError.set(transitionErrorMessage(error));
    } finally {
      this.busyId.set(null);
      // Tras éxito o fallo se vuelve a leer: el estado real lo decide el servidor.
      this.tasks.reload();
    }
  }

  // --- crear / editar (solo en modo episodio) ---
  protected readonly model = signal({ ...EMPTY_TASK });
  protected readonly f = form(this.model, (p) => {
    required(p.title, { message: 'Escribe el título de la actividad.' });
    maxLength(p.title, 150, { message: 'Máximo 150 caracteres.' });
    maxLength(p.instructions, GUIDE_MAX, { message: `Máximo ${GUIDE_MAX} caracteres.` });
    maxLength(p.precautions, GUIDE_MAX, { message: `Máximo ${GUIDE_MAX} caracteres.` });
    maxLength(p.relevantInfo, GUIDE_MAX, { message: `Máximo ${GUIDE_MAX} caracteres.` });
    validate(p.title, ({ value }) => (value().trim() === '' ? { kind: 'blank', message: 'Escribe el título de la actividad.' } : undefined));
    validate(p.dueDate, ({ value }) =>
      value() && Number.isNaN(new Date(value()).getTime()) ? { kind: 'invalid-date', message: 'Fecha no válida.' } : undefined,
    );
  });

  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected error(field: FieldTree<string>): string | null {
    const state = field();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.formError.set('');
    this.f().reset({ ...EMPTY_TASK });
    this.formMode.set('create');
  }

  protected openEdit(t: Tarea): void {
    this.viewing.set(null);
    this.editing.set(t);
    this.formError.set('');
    this.f().reset({
      title: t.title,
      description: t.description ?? '',
      instructions: t.instructions ?? '',
      precautions: t.precautions ?? '',
      relevantInfo: t.relevantInfo ?? '',
      dueDate: t.dueDate ? toDateTimeLocalValue(new Date(t.dueDate)) : '',
    });
    this.formMode.set('edit');
  }

  protected closeForm(): void {
    this.formMode.set(null);
    this.editing.set(null);
  }

  protected openDelete(t: Tarea): void {
    this.viewing.set(null);
    this.deleteError.set('');
    this.deleting.set(t);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    const episodeId = this.episodeId();
    if (episodeId === null) return;
    const editing = this.editing();
    void submit(this.f, async () => {
      this.formError.set('');
      this.saving.set(true);
      const m = this.model();
      const optional = (value: string) => (value.trim() ? value.trim() : undefined);
      try {
        if (editing) {
          await new Promise<void>((resolve, reject) =>
            this.api
              .editTask(editing.id, {
                title: m.title.trim(),
                description: optional(m.description),
                instructions: optional(m.instructions),
                precautions: optional(m.precautions),
                relevantInfo: optional(m.relevantInfo),
                dueDate: m.dueDate ? new Date(m.dueDate).toISOString() : null,
              })
              .subscribe({ next: () => resolve(), error: reject }),
          );
          this.notice.show('Actividad actualizada.', 'info');
        } else {
          await new Promise<void>((resolve, reject) =>
            this.api
              .createTask({
                episodeId,
                title: m.title.trim(),
                ...(m.description.trim() ? { description: m.description.trim() } : {}),
                ...(m.instructions.trim() ? { instructions: m.instructions.trim() } : {}),
                ...(m.precautions.trim() ? { precautions: m.precautions.trim() } : {}),
                ...(m.relevantInfo.trim() ? { relevantInfo: m.relevantInfo.trim() } : {}),
                ...(m.dueDate ? { dueDate: new Date(m.dueDate).toISOString() } : {}),
              })
              .subscribe({ next: () => resolve(), error: reject }),
          );
          this.notice.show('Actividad creada.', 'info');
          this.size.set(TASK_PAGE_SIZE);
        }
        this.closeForm();
        this.tasks.reload();
      } catch (error) {
        this.formError.set(saveErrorMessage(error, !!editing));
      } finally {
        this.saving.set(false);
      }
    });
  }

  protected async remove(t: Tarea): Promise<void> {
    this.deleteError.set('');
    this.deleteBusy.set(true);
    try {
      await new Promise<void>((resolve, reject) => this.api.deleteTask(t.id).subscribe({ next: () => resolve(), error: reject }));
      this.notice.show('Actividad eliminada.', 'info');
      this.deleting.set(null);
      this.tasks.reload();
    } catch (error) {
      this.deleteError.set(deleteErrorMessage(error));
    } finally {
      this.deleteBusy.set(false);
    }
  }
}
