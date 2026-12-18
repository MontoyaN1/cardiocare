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
  ListScroll,
  NoticeService,
  PaginaTareas,
  SessionStore,
  State,
  Tarea,
} from '@cardiocare/shared';
import { CareApi, isOverdue, NEXT_STATUS, TASK_PAGE_MAX, TASK_PAGE_SIZE, TASK_PAGE_STEP, TASKS_URL } from '../data/care.api';

const STATUS: Record<EstadoTarea, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pendiente', tone: 'warning' },
  IN_PROGRESS: { label: 'En curso', tone: 'info' },
  COMPLETED: { label: 'Completada', tone: 'success' },
};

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

function createErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa los datos de la actividad.';
    if (error.status === 403) return 'No tienes permiso para crear actividades.';
    if (error.status === 404) return 'El episodio ya no existe.';
  }
  return 'No se pudo crear la actividad. Inténtalo de nuevo.';
}

/**
 * Actividades asistenciales. Con `episodeId` lista y crea las de ese episodio; sin él muestra las de
 * todos los episodios (vista de solo seguimiento, con enlace al episodio).
 */
@Component({
  selector: 'cc-task-panel',
  imports: [FormField, Field, Badge, State, ListScroll, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './section.css',
  template: `
    <section class="cc-stack" [attr.aria-labelledby]="showTitle() ? 'tasks-title' : null" [attr.aria-label]="showTitle() ? null : 'Actividades'">
      @if (showTitle()) {
        <h2 id="tasks-title" class="cc-title">Actividades</h2>
      }

      @if (episodeId() !== null && canWrite() && !closed()) {
        <form
          class="register cc-stack"
          [class.cc-card]="showTitle()"
          novalidate
          (submit)="onCreate($event)"
          aria-label="Nueva actividad"
        >
          <div class="fields">
            <cc-field label="Título" inputId="task-title" [required]="true" [error]="error(f.title)">
              <input id="task-title" class="cc-input" autocomplete="off" [formField]="f.title" [attr.aria-invalid]="!!error(f.title)" />
            </cc-field>
            <cc-field label="Fecha límite" inputId="task-due" [error]="error(f.dueDate)">
              <input id="task-due" class="cc-input" type="datetime-local" [formField]="f.dueDate" [attr.aria-invalid]="!!error(f.dueDate)" />
            </cc-field>
          </div>
          <cc-field label="Descripción" inputId="task-desc">
            <textarea id="task-desc" class="cc-input" rows="2" [formField]="f.description"></textarea>
          </cc-field>
          @if (createError()) {
            <p class="cc-alert cc-alert--error" role="alert" data-testid="task-create-error">{{ createError() }}</p>
          }
          <div class="actions cc-cluster">
            <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="creating()">
              {{ creating() ? 'Guardando…' : 'Crear actividad' }}
            </button>
          </div>
        </form>
      } @else if (closed()) {
        <p class="cc-muted">El episodio está cerrado: no se crean nuevas actividades.</p>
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

      @if (tasks.isLoading()) {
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
            <table class="cc-table">
              <caption class="cc-visually-hidden">
                Actividades asistenciales
              </caption>
              <thead>
                <tr>
                  <th scope="col">Actividad</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Fecha límite</th>
                  @if (episodeId() === null) {
                    <th scope="col">Episodio</th>
                  }
                  <th scope="col"><span class="cc-visually-hidden">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                @for (t of data.content; track t.id) {
                  <tr [attr.data-overdue]="overdue(t) ? 'true' : null">
                    <td data-label="Actividad">
                      <strong>{{ t.title }}</strong>
                      @if (t.description) {
                        <span class="cc-muted"> — {{ t.description }}</span>
                      }
                    </td>
                    <td data-label="Estado"><cc-badge [tone]="info(t.status).tone">{{ info(t.status).label }}</cc-badge></td>
                    <td data-label="Fecha límite">
                      <span class="overdue-cell">
                        {{ dateTime(t.dueDate) }}
                        @if (overdue(t)) {
                          <cc-badge tone="danger">Vencida</cc-badge>
                        }
                      </span>
                    </td>
                    @if (episodeId() === null) {
                      <td data-label="Episodio"><a [routerLink]="['..', 'episodes', t.episodeId]">Episodio #{{ t.episodeId }}</a></td>
                    }
                    <td data-label="Acción">
                      @if (canWrite() && next(t); as step) {
                        <button class="cc-btn cc-hit" type="button" [disabled]="busyId() === t.id" (click)="advance(t)">
                          {{ step.action }}
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </cc-list-scroll>
        }
      }
    </section>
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
  protected readonly canWrite = computed(() => this.session.can({ permissions: ['tasks:write'] }));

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

  // --- creación (solo en modo episodio) ---
  protected readonly model = signal({ title: '', description: '', dueDate: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.title, { message: 'Escribe el título de la actividad.' });
    maxLength(p.title, 150, { message: 'Máximo 150 caracteres.' });
    validate(p.title, ({ value }) => (value().trim() === '' ? { kind: 'blank', message: 'Escribe el título de la actividad.' } : undefined));
    validate(p.dueDate, ({ value }) =>
      value() && Number.isNaN(new Date(value()).getTime()) ? { kind: 'invalid-date', message: 'Fecha no válida.' } : undefined,
    );
  });

  protected readonly creating = signal(false);
  protected readonly createError = signal('');

  protected error(field: FieldTree<string>): string | null {
    const state = field();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected onCreate(event: Event): void {
    event.preventDefault();
    const episodeId = this.episodeId();
    if (episodeId === null) return;
    void submit(this.f, async () => {
      this.createError.set('');
      this.creating.set(true);
      try {
        const m = this.model();
        await new Promise<void>((resolve, reject) =>
          this.api
            .createTask({
              episodeId,
              title: m.title.trim(),
              ...(m.description.trim() ? { description: m.description.trim() } : {}),
              ...(m.dueDate ? { dueDate: new Date(m.dueDate).toISOString() } : {}),
            })
            .subscribe({ next: () => resolve(), error: reject }),
        );
        this.notice.show('Actividad creada.', 'info');
        this.f().reset({ title: '', description: '', dueDate: '' });
        this.size.set(TASK_PAGE_SIZE);
        this.tasks.reload();
      } catch (error) {
        this.createError.set(createErrorMessage(error));
      } finally {
        this.creating.set(false);
      }
    });
  }
}
