import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Badge, formatDateTime, Handover, Icon, NoticeService, PaginaTareas, SessionStore, State } from '@cardiocare/shared';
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

/** Una entrega de turno SBAR: estado, confirmar recepción y consulta de pendientes del episodio. */
@Component({
  selector: 'cc-handover-card',
  imports: [Badge, State, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './handover-card.css',
  template: `
    <article
      class="cc-card cc-stack"
      [attr.data-pending]="pending() ? 'true' : null"
      [attr.aria-label]="'Entrega del episodio ' + handover().episodeId"
    >
      <header class="head cc-cluster">
        <h2 class="cc-title">Episodio #{{ handover().episodeId }}</h2>
        <cc-badge [tone]="pending() ? 'warning' : 'success'">{{ pending() ? 'Pendiente de recepción' : 'Recepción confirmada' }}</cc-badge>
      </header>
      <p class="cc-muted meta">
        Entregó: Profesional #{{ handover().deliveredBy }} · {{ dateTime(handover().deliveredAt) }}
        @if (!pending()) {
          <br />Recibió: Profesional #{{ handover().receivedBy }} · {{ dateTime(handover().receivedAt) }}
        }
      </p>

      <div class="cc-actions">
        <button
          class="cc-btn cc-btn--ghost cc-hit"
          type="button"
          [attr.aria-expanded]="showSbar()"
          (click)="showSbar.set(!showSbar())"
        >
          <cc-icon name="clipboard" />
          {{ showSbar() ? 'Ocultar contenido SBAR' : 'Ver contenido SBAR' }}
        </button>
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

      @if (confirmError()) {
        <p class="cc-alert cc-alert--error" role="alert" data-testid="confirm-error">{{ confirmError() }}</p>
      }

      @if (showSbar()) {
        <dl class="sbar">
          @for (s of sections; track s.key) {
            <div>
              <dt><span class="letter" aria-hidden="true">{{ s.letter }}</span> {{ s.title }}</dt>
              <dd>{{ handover()[s.key] }}</dd>
            </div>
          }
        </dl>
      }

      @if (showPending()) {
        <section class="cc-stack" aria-label="Actividades pendientes del episodio" data-testid="pending-tasks">
          <p class="cc-muted">Actividades PENDING del episodio que quedan a cargo de quien recibió la entrega.</p>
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
                  <li>
                    <strong>{{ t.title }}</strong>
                    <span class="cc-muted">
                      · {{ t.assigneeId ? 'Profesional #' + t.assigneeId : 'Sin asignar'
                      }}@if (t.dueDate) {
                        · límite {{ dateTime(t.dueDate) }}
                      }
                    </span>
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
  private readonly episodeId = computed(() => this.handover().episodeId);
  protected readonly canReceive = computed(() => this.session.can({ permissions: ['handovers:receive'] }));
  protected readonly canTasks = computed(() => this.session.can({ permissions: ['tasks:read'] }));

  protected readonly confirming = signal(false);
  protected readonly confirmError = signal('');
  protected readonly showSbar = signal(false);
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
