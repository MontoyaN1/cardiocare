import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  Badge,
  formatDate,
  formatDateTime,
  Icon,
  ListScroll,
  Paciente,
  PaginaEpisodios,
  PaginaPacientes,
  SessionStore,
  State,
} from '@cardiocare/shared';
import { DEFAULT_PAGE_SIZE, EPISODES_URL, PAGE_SIZE_MAX, PAGE_SIZE_STEP, PATIENTS_URL, sexLabel } from '../data/clinical.api';
import { PatientForm } from './patient-form';

const SEARCH_DEBOUNCE_MS = 300;

@Component({
  selector: 'cc-patient-list',
  imports: [ListScroll, State, Icon, PatientForm, Badge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './patient-list.css',
  host: { '(document:keydown.escape)': 'closeOverlays()' },
  template: `
    <section class="cc-stack">
      <div class="cc-card cc-stack" data-testid="patient-board">
        <div class="cc-toolbar">
          <h2 class="cc-title">Pacientes</h2>
          @if (canCreate()) {
            <button type="button" class="cc-btn cc-btn--primary cc-hit" data-testid="patient-add" (click)="openCreate()">
              <cc-icon name="plus" />
              Agregar paciente
            </button>
          }
        </div>

        <div class="cc-cluster">
          <button
            type="button"
            class="cc-btn cc-btn--ghost cc-hit"
            data-testid="patient-filter-toggle"
            [attr.aria-expanded]="filtersOpen()"
            aria-controls="patient-filter-panel"
            (click)="filtersOpen.set(!filtersOpen())"
          >
            <cc-icon name="filter" />
            Filtros
            @if (hasFilter()) {
              <span class="filter-active" aria-label="Filtros activos"></span>
            }
          </button>
          @if (hasFilter() && !filtersOpen()) {
            <button class="cc-btn cc-btn--ghost cc-hit" type="button" data-testid="patient-filter-clear" (click)="clearFilter()">
              <cc-icon name="x" />
              Limpiar
            </button>
          }
          <a class="cc-help-link" href="/documentacion#clinico">¿Cómo funciona Clínico?</a>
        </div>

        @if (filtersOpen()) {
          <form
            id="patient-filter-panel"
            class="search cc-cluster"
            role="search"
            data-testid="patient-filter"
            (submit)="onSearchSubmit($event)"
          >
            <label class="cc-visually-hidden" for="patient-search">Buscar paciente</label>
            <input
              id="patient-search"
              class="cc-input"
              type="search"
              placeholder="Nombre, apellido o documento"
              autocomplete="off"
              [value]="draft()"
              (input)="onSearchInput($event)"
            />
            <button class="cc-btn cc-hit" type="submit">
              <cc-icon name="search" />
              Buscar
            </button>
            @if (hasFilter()) {
              <button class="cc-btn cc-btn--ghost cc-hit" type="button" data-testid="patient-filter-clear" (click)="clearFilter()">
                <cc-icon name="x" />
                Limpiar
              </button>
            }
          </form>
        }

        @if (patients.isLoading() && !patients.hasValue()) {
          <cc-state kind="loading" message="Cargando pacientes…" />
        } @else if (patients.error()) {
          <cc-state kind="error" message="No se pudo cargar la lista de pacientes." (retry)="patients.reload()" />
        } @else if (patients.hasValue()) {
          @let data = patients.value();
          @if (data.content.length === 0) {
            <cc-state
              kind="empty"
              [message]="q() ? 'Ningún paciente coincide con la búsqueda.' : 'Aún no hay pacientes registrados.'"
            />
          } @else {
            <cc-list-scroll
              label="Lista de pacientes"
              [loaded]="data.content.length"
              [total]="data.totalElements"
              [loadingMore]="patients.isLoading()"
              (loadMore)="loadMore()"
            >
              <table class="cc-table" data-testid="patient-list">
                <caption class="cc-visually-hidden">Lista de pacientes</caption>
                <thead>
                  <tr>
                    <th scope="col">Documento</th>
                    <th scope="col">Nombre</th>
                    <th scope="col">Nacimiento</th>
                    <th scope="col">Sexo</th>
                    <th scope="col">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of data.content; track p.id) {
                    <tr>
                      <td data-label="Documento">{{ p.documentType }} {{ p.documentNumber }}</td>
                      <td data-label="Nombre">{{ p.firstName }} {{ p.lastName }}</td>
                      <td data-label="Nacimiento">{{ date(p.birthDate) }}</td>
                      <td data-label="Sexo">{{ sex(p.sex) }}</td>
                      <td data-label="Acciones">
                        <button
                          type="button"
                          class="cc-btn cc-btn--secondary cc-hit"
                          [attr.aria-label]="'Ver ' + p.firstName + ' ' + p.lastName"
                          (click)="openView(p)"
                        >
                          <cc-icon name="eye" />
                          Ver
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </cc-list-scroll>
          }
        }
      </div>
    </section>

    @if (creating()) {
      <div class="cc-modal-backdrop" (click)="creating.set(false)">
        <div
          class="cc-modal cc-modal--wide cc-card cc-stack"
          role="dialog"
          aria-modal="true"
          aria-labelledby="patient-create-title"
          data-testid="patient-create"
          (click)="$event.stopPropagation()"
        >
          <div class="cc-toolbar">
            <h2 class="cc-title" id="patient-create-title">Agregar paciente</h2>
            <button type="button" class="cc-btn cc-btn--ghost cc-btn--icon cc-hit" (click)="creating.set(false)" aria-label="Cerrar">
              <cc-icon name="x" />
            </button>
          </div>
          <p class="cc-muted">Solo datos ficticios. Tras guardar se abre la ficha del paciente.</p>
          <cc-patient-form [embedded]="true" (saved)="onCreated($event)" (cancelled)="creating.set(false)" />
        </div>
      </div>
    }

    @if (viewing(); as p) {
      <div class="cc-modal-backdrop" (click)="closeView()">
        <div
          class="cc-modal cc-modal--wide cc-card cc-stack"
          role="dialog"
          aria-modal="true"
          aria-labelledby="patient-view-title"
          data-testid="patient-view"
          (click)="$event.stopPropagation()"
        >
          <div class="cc-toolbar">
            <h2 class="cc-title" id="patient-view-title">{{ p.firstName }} {{ p.lastName }}</h2>
            <button type="button" class="cc-btn cc-btn--ghost cc-btn--icon cc-hit" (click)="closeView()" aria-label="Cerrar">
              <cc-icon name="x" />
            </button>
          </div>

          <dl class="summary">
            <div class="summary__item">
              <dt>Documento</dt>
              <dd>{{ p.documentType }} {{ p.documentNumber }}</dd>
            </div>
            <div class="summary__item">
              <dt>Nacimiento</dt>
              <dd>{{ date(p.birthDate) }}</dd>
            </div>
            <div class="summary__item">
              <dt>Sexo</dt>
              <dd>{{ sex(p.sex) }}</dd>
            </div>
            <div class="summary__item">
              <dt>Registrado</dt>
              <dd>{{ dateTime(p.createdAt) }}</dd>
            </div>
          </dl>

          <section class="cc-stack view-block" aria-labelledby="patient-view-episodes">
            <h3 class="cc-title" id="patient-view-episodes">Episodios</h3>
            @if (viewEpisodes.isLoading()) {
              <cc-state kind="loading" message="Cargando episodios…" />
            } @else if (viewEpisodes.error()) {
              <cc-state kind="error" message="No se pudieron cargar los episodios." (retry)="viewEpisodes.reload()" />
            } @else if (viewEpisodes.hasValue()) {
              @if (viewEpisodes.value().content.length === 0) {
                <p class="cc-muted">Aún no tiene episodios.</p>
              } @else {
                <ul class="episode-chips">
                  @for (e of viewEpisodes.value().content; track e.id) {
                    <li>
                      <cc-badge [tone]="e.status === 'ACTIVE' ? 'success' : 'neutral'">
                        #{{ e.id }} · {{ e.status === 'ACTIVE' ? 'Activo' : 'Cerrado' }}
                      </cc-badge>
                      <span class="cc-muted">Ingreso {{ dateTime(e.admissionDate) }}</span>
                    </li>
                  }
                </ul>
              }
            }
          </section>

          <div class="cc-actions">
            <button type="button" class="cc-btn cc-btn--primary cc-hit" (click)="manage(p.id)">
              <cc-icon name="edit" />
              Gestionar episodios
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class PatientList {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);

  protected readonly date = formatDate;
  protected readonly dateTime = formatDateTime;
  protected readonly sex = sexLabel;
  protected readonly canCreate = computed(() => this.session.can({ permissions: ['patients:write'] }));
  protected readonly filtersOpen = signal(false);
  protected readonly creating = signal(false);
  protected readonly viewing = signal<Paciente | null>(null);
  protected readonly size = signal(DEFAULT_PAGE_SIZE);

  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly q = computed(() => (this.params().get('q') ?? '').trim());
  protected readonly hasFilter = computed(() => this.q() !== '');

  protected readonly draft = signal(this.q());
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected readonly patients = httpResource<PaginaPacientes>(() => ({
    url: PATIENTS_URL,
    params: { page: 0, size: this.size(), ...(this.q() ? { q: this.q() } : {}) },
  }));

  protected readonly viewEpisodes = httpResource<PaginaEpisodios>(() => {
    const p = this.viewing();
    return p ? { url: EPISODES_URL, params: { patientId: p.id, size: 50 } } : undefined;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected openCreate(): void {
    this.viewing.set(null);
    this.creating.set(true);
  }

  protected openView(p: Paciente): void {
    this.creating.set(false);
    this.viewing.set(p);
  }

  protected closeView(): void {
    this.viewing.set(null);
  }

  protected closeOverlays(): void {
    this.creating.set(false);
    this.viewing.set(null);
  }

  protected manage(id: number): void {
    this.viewing.set(null);
    void this.router.navigate([id], { relativeTo: this.route });
  }

  protected loadMore(): void {
    if (this.size() >= PAGE_SIZE_MAX) return;
    this.size.update((n) => Math.min(PAGE_SIZE_MAX, n + PAGE_SIZE_STEP));
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.draft.set(value);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.go(value.trim()), SEARCH_DEBOUNCE_MS);
  }

  protected onSearchSubmit(event: Event): void {
    event.preventDefault();
    clearTimeout(this.timer);
    this.go(this.draft().trim());
  }

  protected clearFilter(): void {
    clearTimeout(this.timer);
    this.draft.set('');
    this.go('');
  }

  private go(q: string): void {
    this.size.set(DEFAULT_PAGE_SIZE);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParamsHandling: 'merge',
      queryParams: { q: q || null, page: null, size: null },
    });
  }

  protected onCreated(id: number): void {
    this.creating.set(false);
    void this.router.navigate([id], { relativeTo: this.route });
  }
}
