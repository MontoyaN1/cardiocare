import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import {
  Badge,
  formatDate,
  formatDateTime,
  Handover,
  Icon,
  NoticeService,
  PaginaTareas,
  SessionStore,
  State,
  TaskGuidance,
} from '@cardiocare/shared';
import { isPending, SBAR_SECTIONS, ShiftsApi, TASKS_URL } from '../data/shifts.api';
import { roleLabel } from '../shift-roles';

function confirmErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 403) return 'No tienes permiso para confirmar la recepción de entregas.';
    if (error.status === 404) return 'La entrega ya no existe.';
    if (error.status === 409) return 'Esta entrega ya fue confirmada antes.';
  }
  return 'No se pudo confirmar la recepción. Inténtalo de nuevo.';
}

/** Una entrega de turno SBAR: estado, confirmar recepción y consulta de pendientes del episodio. */
@Component({
  selector: 'cc-handover-card',
  imports: [Badge, State, Icon, TaskGuidance],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './handover-card.css',
  template: `
    <article
      class="cc-card cc-stack"
      [attr.data-pending]="pending() ? 'true' : null"
      [attr.aria-label]="'Entrega del episodio ' + handover().episodeId"
    >
      <header class="head cc-cluster">
        <div class="title">
          <h2 class="cc-title">Episodio #{{ handover().episodeId }}</h2>
          @if (episode()?.patientName; as name) {
            <p class="patient" data-testid="handover-patient">{{ name }}</p>
          }
        </div>
        <cc-badge [tone]="pending() ? 'warning' : 'success'">{{ pending() ? 'Pendiente de recepción' : 'Recepción confirmada' }}</cc-badge>
      </header>
      <p class="cc-muted meta">
        <span class="person">
          Entregó: {{ handover().deliveredByName || 'Profesional no disponible' }}
          @if (handover().deliveredByRoles?.length) {
            <cc-badge tone="neutral" data-testid="delivered-role">{{ role(handover().deliveredByRoles) }}</cc-badge>
          }
          · {{ dateTime(handover().deliveredAt) }}
        </span>
        @if (!pending()) {
          <span class="person">
            Recibió: {{ handover().receivedByName || 'Profesional no disponible' }}
            @if (handover().receivedByRoles?.length) {
              <cc-badge tone="neutral" data-testid="received-role">{{ role(handover().receivedByRoles) }}</cc-badge>
            }
            · {{ dateTime(handover().receivedAt) }}
          </span>
        }
      </p>

      @if (episode(); as e) {
        <section class="details" [attr.data-open]="showDetails() ? 'true' : null">
          <button
            class="details__toggle cc-hit"
            type="button"
            [attr.aria-expanded]="showDetails()"
            [attr.aria-controls]="'ho-details-' + handover().id"
            data-testid="details-toggle"
            (click)="showDetails.set(!showDetails())"
          >
            <cc-icon name="user" />
            <span>{{ showDetails() ? 'Ocultar datos del paciente y episodio' : 'Ver datos del paciente y episodio' }}</span>
            <span class="details__chevron" aria-hidden="true"></span>
          </button>
          @if (showDetails()) {
            <div class="details__body" [id]="'ho-details-' + handover().id" data-testid="episode-details">
              <div class="details__group">
                <h3 class="details__title">Paciente</h3>
                <dl class="details__grid">
                  <div><dt>Nombre</dt><dd>{{ e.patientName || none }}</dd></div>
                  <div><dt>Documento</dt><dd>{{ e.patientDocument || none }}</dd></div>
                  <div><dt>Nacimiento</dt><dd>{{ e.patientBirthDate ? date(e.patientBirthDate) : none }}</dd></div>
                  <div><dt>Edad</dt><dd>{{ age(e.patientBirthDate) }}</dd></div>
                  <div><dt>Sexo</dt><dd>{{ sexLabel(e.patientSex) }}</dd></div>
                </dl>
              </div>
              <div class="details__group">
                <h3 class="details__title">Episodio</h3>
                <dl class="details__grid">
                  <div><dt>Número</dt><dd>#{{ e.id }}</dd></div>
                  <div><dt>Estado</dt><dd>{{ statusLabel(e.status) }}</dd></div>
                  <div><dt>Ingreso</dt><dd>{{ dateTime(e.admissionDate) }}</dd></div>
                  <div><dt>Alta</dt><dd>{{ e.dischargeDate ? dateTime(e.dischargeDate) : 'Sin alta' }}</dd></div>
                  <div><dt>Días de estancia</dt><dd>{{ stayDays(e.admissionDate, e.dischargeDate) }}</dd></div>
                </dl>
              </div>
            </div>
          }
        </section>
      }

      <dl class="sbar" data-testid="sbar">
        @for (s of sections; track s.key) {
          <div>
            <dt><span class="letter" aria-hidden="true">{{ s.letter }}</span> {{ s.title }}</dt>
            <dd>{{ handover()[s.key] }}</dd>
          </div>
        }
      </dl>

      @if ((pending() && canReceive()) || (!pending() && canTasks())) {
        <div class="cc-actions card-actions">
          @if (pending() && canReceive()) {
            <button class="cc-btn cc-btn--primary cc-hit" type="button" [disabled]="confirming()" (click)="confirm()">
              <cc-icon name="check" />
              {{ confirming() ? 'Confirmando…' : 'Confirmar recepción' }}
            </button>
          }
          @if (!pending() && canTasks()) {
            <button
              class="cc-btn cc-btn--secondary cc-hit"
              type="button"
              [attr.aria-expanded]="showPending()"
              (click)="showPending.set(!showPending())"
            >
              <cc-icon name="clipboard" />
              {{ showPending() ? 'Ocultar actividades pendientes' : 'Ver actividades pendientes' }}
            </button>
          }
        </div>
      }

      @if (confirmError()) {
        <p class="cc-alert cc-alert--error" role="alert" data-testid="confirm-error">{{ confirmError() }}</p>
      }

      @if (showPending()) {
        <section class="cc-stack" aria-label="Actividades pendientes del episodio" data-testid="pending-tasks">
          <p class="cc-muted">Actividades pendientes del episodio que quedan a cargo de quien recibió la entrega. Abre cada una para ver su guía.</p>
          @if (tasks.isLoading()) {
            <cc-state kind="loading" message="Cargando pendientes…" />
          } @else if (tasks.error()) {
            <cc-state kind="error" message="No se pudieron cargar las actividades." (retry)="tasks.reload()" />
          } @else if (tasks.hasValue()) {
            @if (tasks.value().content.length === 0) {
              <p class="cc-muted">Sin actividades pendientes.</p>
            } @else {
              <ul class="pending">
                @for (t of tasks.value().content; track t.id) {
                  <li class="task" data-testid="pending-task">
                    <details>
                      <summary class="task__summary">
                        <span class="task__title">{{ t.title }}</span>
                        <span class="task__meta">
                          <span class="person" data-testid="task-assignee">
                            A cargo de: {{ t.assigneeName || (t.assigneeId ? 'Profesional no disponible' : 'Sin asignar') }}
                            @if (t.assigneeRoles?.length) {
                              <cc-badge tone="neutral">{{ role(t.assigneeRoles) }}</cc-badge>
                            }
                          </span>
                          @if (t.dueDate) {
                            <span>Límite: {{ dateTime(t.dueDate) }}</span>
                          }
                        </span>
                        <span class="task__hint" aria-hidden="true">Ver guía</span>
                      </summary>
                      <cc-task-guidance class="task__guide" [task]="t" />
                    </details>
                  </li>
                }
              </ul>
            }
          }
        </section>
      }
    </article>
  `,
})
export class HandoverCard {
  private readonly api = inject(ShiftsApi);
  private readonly notice = inject(NoticeService);
  private readonly session = inject(SessionStore);

  readonly handover = input.required<Handover>();
  /** Se emite tras confirmar (o si ya estaba confirmada) para que la lista vuelva a leer el estado real. */
  readonly confirmed = output<void>();

  protected readonly sections = SBAR_SECTIONS;
  protected readonly dateTime = formatDateTime;
  protected readonly role = (roles: readonly string[] | null | undefined) => roleLabel(roles ?? undefined);
  protected readonly date = formatDate;
  protected readonly none = 'Sin información disponible';
  protected readonly episode = computed(() => this.handover().episode);
  protected readonly showDetails = signal(false);
  protected readonly pending = computed(() => isPending(this.handover()));
  private readonly episodeId = computed(() => this.handover().episodeId);
  protected readonly canReceive = computed(() => this.session.can({ permissions: ['handovers:receive'] }));
  protected readonly canTasks = computed(() => this.session.can({ permissions: ['tasks:read'] }));

  protected readonly confirming = signal(false);
  protected readonly confirmError = signal('');
  protected readonly showPending = signal(false);

  protected readonly tasks = httpResource<PaginaTareas>(() =>
    this.showPending() && this.canTasks()
      ? { url: TASKS_URL, params: { episodeId: this.episodeId(), status: 'PENDING', size: 50 } }
      : undefined,
  );

  protected sexLabel(value: string | null | undefined): string {
    if (!value) return this.none;
    const known: Record<string, string> = { F: 'Femenino', M: 'Masculino' };
    return known[value.toUpperCase()] ?? value;
  }

  protected statusLabel(value: string): string {
    const known: Record<string, string> = { ACTIVE: 'Activo', CLOSED: 'Cerrado' };
    return known[value] ?? value;
  }

  protected age(birthDate: string | null | undefined): string {
    if (!birthDate) return this.none;
    const birth = new Date(`${birthDate}T00:00:00`);
    if (Number.isNaN(birth.getTime())) return this.none;
    const now = new Date();
    let years = now.getFullYear() - birth.getFullYear();
    const beforeBirthday =
      now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
    if (beforeBirthday) years--;
    return `${years} años`;
  }

  protected stayDays(admission: string, discharge: string | null | undefined): string {
    const start = new Date(admission).getTime();
    const end = discharge ? new Date(discharge).getTime() : Date.now();
    if (Number.isNaN(start) || Number.isNaN(end) || end < start) return this.none;
    const days = Math.floor((end - start) / 86_400_000);
    return days === 1 ? '1 día' : `${days} días`;
  }

  protected async confirm(): Promise<void> {
    const me = this.session.user();
    if (!me) return;
    this.confirmError.set('');
    this.confirming.set(true);
    try {
      await new Promise<void>((resolve, reject) =>
        this.api.confirmHandover(this.handover().id, me.id).subscribe({ next: () => resolve(), error: reject }),
      );
      this.notice.show('Recepción confirmada. Las actividades pendientes pasaron a tu cargo.', 'info');
      this.showPending.set(this.canTasks());
    } catch (error) {
      this.confirmError.set(confirmErrorMessage(error));
    } finally {
      this.confirming.set(false);
      this.confirmed.emit();
    }
  }
}
