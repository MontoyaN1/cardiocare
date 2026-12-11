import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Badge, formatDateTime, Handover, NoticeService, PaginaTareas, SessionStore, State } from '@cardiocare/shared';
import { isPending, SBAR_SECTIONS, ShiftsApi, TASKS_URL } from '../data/shifts.api';

function confirmErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 403) return 'No tienes permiso para confirmar la recepción de entregas.';
    if (error.status === 404) return 'La entrega ya no existe.';
    if (error.status === 409) return 'Esta entrega ya fue confirmada antes.';
  }
  return 'No se pudo confirmar la recepción. Inténtalo de nuevo.';
}

/** Una entrega de turno SBAR con su estado, la acción de confirmar recepción y las pendientes del episodio. */
@Component({
  selector: 'cc-handover-card',
  imports: [Badge, State],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './handover-card.css',
  template: `
    <article class="cc-card cc-stack" [attr.data-pending]="pending() ? 'true' : null" [attr.aria-label]="'Entrega del episodio ' + handover().episodeId">
      <header class="head cc-cluster">
        <h2 class="cc-title">Episodio #{{ handover().episodeId }}</h2>
        <cc-badge [tone]="pending() ? 'warning' : 'success'">{{ pending() ? 'Pendiente de recepción' : 'Recibida' }}</cc-badge>
      </header>
      <p class="cc-muted meta">
        Entregó: Profesional #{{ handover().deliveredBy }} · {{ dateTime(handover().deliveredAt) }}
        @if (!pending()) {
          <br />Recibió: Profesional #{{ handover().receivedBy }} · {{ dateTime(handover().receivedAt) }}
        }
      </p>

      <dl class="sbar">
        @for (s of sections; track s.key) {
          <div>
            <dt><span class="letter" aria-hidden="true">{{ s.letter }}</span> {{ s.title }}</dt>
            <dd>{{ handover()[s.key] }}</dd>
          </div>
        }
      </dl>

      @if (confirmError()) {
        <p class="cc-alert cc-alert--error" role="alert" data-testid="confirm-error">{{ confirmError() }}</p>
      }

      <div class="actions cc-cluster">
        @if (pending() && canReceive()) {
          <button class="cc-btn cc-btn--primary cc-hit" type="button" [disabled]="confirming()" (click)="confirm()">
            {{ confirming() ? 'Confirmando…' : 'Confirmar recepción' }}
          </button>
        }
        @if (!pending() && canTasks()) {
          <button class="cc-btn cc-hit" type="button" [attr.aria-expanded]="showPending()" (click)="showPending.set(!showPending())">
            {{ showPending() ? 'Ocultar actividades pendientes' : 'Ver actividades pendientes del episodio' }}
          </button>
        }
      </div>

      @if (showPending()) {
        <section class="cc-stack" aria-label="Actividades pendientes del episodio" data-testid="pending-tasks">
          @if (tasks.isLoading()) {
            <cc-state kind="loading" message="Cargando actividades pendientes…" />
          } @else if (tasks.error()) {
            <cc-state kind="error" message="No se pudieron cargar las actividades." (retry)="tasks.reload()" />
          } @else if (tasks.hasValue()) {
            @if (tasks.value().content.length === 0) {
              <p class="cc-muted">No hay actividades pendientes en este episodio.</p>
            } @else {
              <ul class="pending">
                @for (t of tasks.value().content; track t.id) {
                  <li>
                    <strong>{{ t.title }}</strong>
                    <span class="cc-muted"> · {{ t.assigneeId ? 'Profesional #' + t.assigneeId : 'Sin asignar' }}@if (t.dueDate) { · límite {{ dateTime(t.dueDate) }} }</span>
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
  protected readonly pending = computed(() => isPending(this.handover()));
  // Valor primitivo: el resource no se vuelve a pedir cuando la lista recarga la misma entrega.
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
