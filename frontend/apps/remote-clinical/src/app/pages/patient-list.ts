import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { formatDate, Paginator, PaginaPacientes, SessionStore, State } from '@cardiocare/shared';
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, PATIENTS_URL, sexLabel } from '../data/clinical.api';

const SEARCH_DEBOUNCE_MS = 300;

function intParam(value: string | null, fallback: number, min: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= min ? n : fallback;
}

@Component({
  selector: 'cc-patient-list',
  imports: [RouterLink, Paginator, State],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './patient-list.css',
  template: `
    <section class="cc-stack">
      <header class="head cc-cluster">
        <h1 class="cc-title">Pacientes</h1>
        @if (canCreate()) {
          <a class="cc-btn cc-btn--primary cc-hit" routerLink="new">Nuevo paciente</a>
        }
      </header>

      <form class="search cc-cluster" role="search" (submit)="onSearchSubmit($event)">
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
        <button class="cc-btn cc-hit" type="submit">Buscar</button>
      </form>

      @if (patients.isLoading()) {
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
          <div class="cc-table-wrap">
            <table class="cc-table">
              <caption class="cc-visually-hidden">
                Lista de pacientes
              </caption>
              <thead>
                <tr>
                  <th scope="col">Documento</th>
                  <th scope="col">Nombre</th>
                  <th scope="col">Nacimiento</th>
                  <th scope="col">Sexo</th>
                  <th scope="col"><span class="cc-visually-hidden">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                @for (p of data.content; track p.id) {
                  <tr>
                    <td data-label="Documento">{{ p.documentType }} {{ p.documentNumber }}</td>
                    <td data-label="Nombre">{{ p.firstName }} {{ p.lastName }}</td>
                    <td data-label="Nacimiento">{{ date(p.birthDate) }}</td>
                    <td data-label="Sexo">{{ sex(p.sex) }}</td>
                    <td data-label="Detalle">
                      <a class="cc-btn cc-hit" [routerLink]="[p.id]" [attr.aria-label]="'Ver ' + p.firstName + ' ' + p.lastName">Ver</a>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <cc-paginator
            [page]="data.page"
            [size]="data.size"
            [total]="data.totalElements"
            [sizes]="sizes"
            (pageChange)="go({ page: $event })"
            (sizeChange)="go({ size: $event, page: 0 })"
          />
        }
      }
    </section>
  `,
})
export class PatientList {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);

  protected readonly sizes = PAGE_SIZES;
  protected readonly date = formatDate;
  protected readonly sex = sexLabel;
  protected readonly canCreate = computed(() => this.session.can({ permissions: ['patients:write'] }));

  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly page = computed(() => intParam(this.params().get('page'), 0, 0));
  protected readonly size = computed(() => intParam(this.params().get('size'), DEFAULT_PAGE_SIZE, 1));
  protected readonly q = computed(() => (this.params().get('q') ?? '').trim());

  /** Texto escrito en el buscador (la URL se actualiza tras una pausa o al enviar). */
  protected readonly draft = signal(this.q());
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected readonly patients = httpResource<PaginaPacientes>(() => ({
    url: PATIENTS_URL,
    params: { page: this.page(), size: this.size(), ...(this.q() ? { q: this.q() } : {}) },
  }));

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.draft.set(value);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.go({ q: value.trim(), page: 0 }), SEARCH_DEBOUNCE_MS);
  }

  protected onSearchSubmit(event: Event): void {
    event.preventDefault();
    clearTimeout(this.timer);
    this.go({ q: this.draft().trim(), page: 0 });
  }

  protected go(change: { page?: number; size?: number; q?: string }): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParamsHandling: 'merge',
      queryParams: {
        page: change.page ?? this.page(),
        size: change.size ?? this.size(),
        q: (change.q ?? this.q()) || null,
      },
    });
  }
}
