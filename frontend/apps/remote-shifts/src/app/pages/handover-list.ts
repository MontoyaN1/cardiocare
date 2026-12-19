import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Handover, Icon, PaginaHandovers, SessionStore, State } from '@cardiocare/shared';
import { HandoverCard } from '../components/handover-card';
import { HANDOVERS_URL, isPending, PAGE_SIZE, PAGE_SIZE_MAX, PAGE_SIZE_STEP } from '../data/shifts.api';
import { HandoverForm } from './handover-form';

/** Entregas de turno (RF-13): pendientes primero, alta en modal, filtro por episodio. */
@Component({
  selector: 'cc-handover-list',
  imports: [State, HandoverCard, HandoverForm, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './handover-list.css',
  host: { '(document:keydown.escape)': 'closeCreate()' },
  template: `
    <section class="cc-stack">
      <div class="cc-card cc-stack" data-testid="handover-board">
        <div class="cc-toolbar">
          <h2 class="cc-title">Entregas</h2>
          @if (canWrite()) {
            <button type="button" class="cc-btn cc-btn--primary cc-hit" data-testid="handover-add" (click)="creating.set(true)">
              <cc-icon name="plus" />
              Agregar entrega
            </button>
          }
        </div>

        <div class="cc-cluster">
          <button
            type="button"
            class="cc-btn cc-btn--ghost cc-hit"
            data-testid="handover-filter-toggle"
            [attr.aria-expanded]="filtersOpen()"
            aria-controls="handover-filter-panel"
            (click)="filtersOpen.set(!filtersOpen())"
          >
            <cc-icon name="filter" />
            Filtros
            @if (episodeId() !== null) {
              <span class="filter-active" aria-label="Filtros activos"></span>
            }
          </button>
          @if (episodeId() !== null && !filtersOpen()) {
            <button class="cc-btn cc-btn--ghost cc-hit" type="button" (click)="clearFilter()">
              <cc-icon name="x" />
              Limpiar
            </button>
          }
          <a class="cc-help-link" href="/documentacion#entregas">¿Qué es una entrega SBAR?</a>
        </div>

        @if (filtersOpen()) {
          <form
            id="handover-filter-panel"
            class="filter cc-cluster"
            role="search"
            data-testid="handover-filter"
            (submit)="applyFilter($event, episodeInput.value)"
          >
            <div class="cc-stack">
              <label class="cc-label" for="handover-episode">Episodio</label>
              <input
                #episodeInput
                id="handover-episode"
                class="cc-input"
                inputmode="numeric"
                autocomplete="off"
                [value]="episodeId() ?? ''"
                placeholder="ID"
              />
            </div>
            <button class="cc-btn cc-hit" type="submit">
              <cc-icon name="filter" />
              Filtrar
            </button>
            @if (episodeId() !== null) {
              <button class="cc-btn cc-btn--ghost cc-hit" type="button" (click)="clearFilter(episodeInput)">
                <cc-icon name="x" />
                Limpiar
              </button>
            }
          </form>
        }

        @if (handovers.isLoading() && !handovers.hasValue()) {
          <cc-state kind="loading" message="Cargando entregas…" />
        } @else if (handovers.error()) {
          <cc-state kind="error" message="No se pudieron cargar las entregas." (retry)="handovers.reload()" />
        } @else if (handovers.hasValue()) {
          @let data = handovers.value();
          @if (data.content.length === 0) {
            <cc-state
              kind="empty"
              [message]="episodeId() !== null ? 'No hay entregas para ese episodio.' : 'Aún no hay entregas de turno.'"
            />
          } @else {
            <p class="cc-muted" data-testid="pending-count">
              {{ pendingCount() }} {{ pendingCount() === 1 ? 'pendiente de recepción' : 'pendientes de recepción' }}
            </p>
            <ul class="list" aria-label="Lista de entregas">
              @for (h of sorted(); track h.id) {
                <li><cc-handover-card [handover]="h" (confirmed)="handovers.reload()" /></li>
              }
            </ul>
            <footer class="list-footer cc-cluster">
              <p class="cc-muted list-meta" aria-live="polite">
                @if (data.content.length >= data.totalElements) {
                  {{ data.totalElements }} entrega{{ data.totalElements === 1 ? '' : 's' }}
                } @else {
                  {{ data.content.length }} de {{ data.totalElements }} entregas
                }
              </p>
              @if (handovers.isLoading()) {
                <span class="cc-muted">Cargando…</span>
              } @else if (data.content.length < data.totalElements) {
                <button type="button" class="cc-btn cc-btn--ghost cc-hit" (click)="loadMore()">Cargar más</button>
              }
            </footer>
          }
        }
      </div>
    </section>

    @if (creating()) {
      <div class="cc-modal-backdrop" (click)="closeCreate()">
        <div
          class="cc-modal cc-modal--wide cc-card cc-stack"
          role="dialog"
          aria-modal="true"
          aria-labelledby="handover-create-title"
          data-testid="handover-create"
          (click)="$event.stopPropagation()"
        >
          <div class="cc-toolbar">
            <h2 class="cc-title" id="handover-create-title">Agregar entrega</h2>
            <button type="button" class="cc-btn cc-btn--ghost cc-btn--icon cc-hit" (click)="closeCreate()" aria-label="Cerrar">
              <cc-icon name="x" />
            </button>
          </div>
          <p class="cc-muted">Complete las 4 secciones SBAR. Quedará pendiente hasta que alguien confirme la recepción.</p>
          <cc-handover-form [embedded]="true" (saved)="onCreated()" (cancelled)="closeCreate()" />
        </div>
      </div>
    }
  `,
})
export class HandoverList {
  private readonly session = inject(SessionStore);

  protected readonly canWrite = computed(() => this.session.can({ permissions: ['handovers:write'] }));
  protected readonly filtersOpen = signal(false);
  protected readonly creating = signal(false);

  protected readonly size = signal(PAGE_SIZE);
  protected readonly episodeId = signal<number | null>(null);

  protected readonly handovers = httpResource<PaginaHandovers>(() => ({
    url: HANDOVERS_URL,
    params: {
      page: 0,
      size: this.size(),
      ...(this.episodeId() !== null ? { episodeId: this.episodeId()! } : {}),
    },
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
    this.size.set(PAGE_SIZE);
  }

  protected clearFilter(input?: HTMLInputElement): void {
    if (input) input.value = '';
    this.episodeId.set(null);
    this.size.set(PAGE_SIZE);
  }

  protected loadMore(): void {
    if (this.size() >= PAGE_SIZE_MAX) return;
    this.size.update((n) => Math.min(PAGE_SIZE_MAX, n + PAGE_SIZE_STEP));
  }

  protected closeCreate(): void {
    this.creating.set(false);
  }

  protected onCreated(): void {
    this.creating.set(false);
    this.handovers.reload();
  }
}
