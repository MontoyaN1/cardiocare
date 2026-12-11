import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Handover, PaginaHandovers, Paginator, SessionStore, State } from '@cardiocare/shared';
import { HandoverCard } from '../components/handover-card';
import { HANDOVERS_URL, isPending, PAGE_SIZE } from '../data/shifts.api';

/** Entregas de turno (RF-13): pendientes primero, con filtro opcional por episodio. */
@Component({
  selector: 'cc-handover-list',
  imports: [RouterLink, State, Paginator, HandoverCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './handover-list.css',
  template: `
    <section class="cc-stack">
      <header class="head cc-cluster">
        <h1 class="cc-title">Entregas de turno</h1>
        @if (canWrite()) {
          <a class="cc-btn cc-btn--primary cc-hit" routerLink="new">Nueva entrega</a>
        }
      </header>

      <form class="filter cc-cluster" role="search" (submit)="applyFilter($event, episodeInput.value)">
        <div class="cc-stack">
          <label class="cc-label" for="handover-episode">Filtrar por episodio (identificador)</label>
          <input #episodeInput id="handover-episode" class="cc-input" inputmode="numeric" autocomplete="off" [value]="episodeId() ?? ''" />
        </div>
        <button class="cc-btn cc-hit" type="submit">Filtrar</button>
        @if (episodeId() !== null) {
          <button class="cc-btn cc-hit" type="button" (click)="clearFilter(episodeInput)">Quitar filtro</button>
        }
      </form>

      <!-- Al recargar se conserva la lista visible: así no se pierden los avisos ni el estado de cada tarjeta. -->
      @if (handovers.isLoading() && !handovers.hasValue()) {
        <cc-state kind="loading" message="Cargando entregas…" />
      } @else if (handovers.error()) {
        <cc-state kind="error" message="No se pudieron cargar las entregas." (retry)="handovers.reload()" />
      } @else if (handovers.hasValue()) {
        @let data = handovers.value();
        @if (data.content.length === 0) {
          <cc-state kind="empty" [message]="episodeId() !== null ? 'No hay entregas para ese episodio.' : 'Aún no hay entregas de turno.'" />
        } @else {
          <p class="cc-muted" data-testid="pending-count">
            {{ pendingCount() }} {{ pendingCount() === 1 ? 'entrega pendiente' : 'entregas pendientes' }} de recepción en esta página.
          </p>
          <ul class="list">
            @for (h of sorted(); track h.id) {
              <li><cc-handover-card [handover]="h" (confirmed)="handovers.reload()" /></li>
            }
          </ul>
          <cc-paginator [page]="data.page" [size]="data.size" [total]="data.totalElements" [sizes]="sizes" (pageChange)="page.set($event)" />
        }
      }
    </section>
  `,
})
export class HandoverList {
  private readonly session = inject(SessionStore);

  protected readonly sizes = [PAGE_SIZE];
  protected readonly canWrite = computed(() => this.session.can({ permissions: ['handovers:write'] }));

  protected readonly page = signal(0);
  protected readonly episodeId = signal<number | null>(null);

  protected readonly handovers = httpResource<PaginaHandovers>(() => ({
    url: HANDOVERS_URL,
    params: { page: this.page(), size: PAGE_SIZE, ...(this.episodeId() !== null ? { episodeId: this.episodeId() as number } : {}) },
  }));

  protected readonly sorted = computed<Handover[]>(() =>
    [...(this.handovers.hasValue() ? this.handovers.value().content : [])].sort(
      (a, b) => Number(isPending(b)) - Number(isPending(a)) || new Date(b.deliveredAt).getTime() - new Date(a.deliveredAt).getTime(),
    ),
  );
  protected readonly pendingCount = computed(() => this.sorted().filter(isPending).length);

  protected applyFilter(event: Event, raw: string): void {
    event.preventDefault();
    const text = raw.trim();
    this.episodeId.set(/^[1-9]\d*$/.test(text) ? Number(text) : null);
    this.page.set(0);
  }

  protected clearFilter(input: HTMLInputElement): void {
    input.value = '';
    this.episodeId.set(null);
    this.page.set(0);
  }
}
