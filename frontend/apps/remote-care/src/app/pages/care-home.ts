import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Badge, Episodio, formatDateTime, Icon, Paciente, PaginaEpisodios, PaginaPacientes, SessionStore, State } from '@cardiocare/shared';
import { EPISODES_URL, PATIENTS_URL } from '../data/care.api';

/** Punto de entrada del seguimiento: episodios (si el rol puede listarlos) y acceso a las actividades. */
@Component({
  selector: 'cc-care-home',
  imports: [RouterLink, Badge, State, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './care-home.css',
  template: `
    <section class="cc-stack">
      <div class="cc-card cc-stack" data-testid="care-board">
        <div class="cc-toolbar">
          <h2 class="cc-title">Seguimiento</h2>
          @if (canTasks()) {
            <a class="cc-btn cc-btn--secondary cc-hit" routerLink="tasks">
              <cc-icon name="clipboard" />
              Actividades
            </a>
          }
        </div>

        <a class="cc-help-link" href="/documentacion#cuidado">¿Cómo funciona Cuidado?</a>

        @if (!canEpisodes()) {
          <p class="cc-alert cc-alert--warning" role="status" data-testid="no-episodes">
            Sin permiso para listar episodios.@if (canTasks()) {
              Use Actividades para entrar a un episodio.
            }
          </p>
        } @else if (episodes.isLoading()) {
          <cc-state kind="loading" message="Cargando episodios…" />
        } @else if (episodes.error()) {
          <cc-state kind="error" message="No se pudieron cargar los episodios." (retry)="episodes.reload()" />
        } @else if (episodes.hasValue()) {
          @if (sorted().length === 0) {
            <cc-state kind="empty" message="Aún no hay episodios registrados." />
          } @else {
            <div class="cc-table-wrap">
              <table class="cc-table" data-testid="care-episode-list">
                <caption class="cc-visually-hidden">Episodios de atención</caption>
                <thead>
                  <tr>
                    <th scope="col">Paciente</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Ingreso</th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  @for (e of sorted(); track e.id) {
                    <tr>
                      <td data-label="Paciente">{{ patientName(e.patientId) }}</td>
                      <td data-label="Estado">
                        <cc-badge [tone]="e.status === 'ACTIVE' ? 'success' : 'neutral'">{{
                          e.status === 'ACTIVE' ? 'Activo' : 'Cerrado'
                        }}</cc-badge>
                      </td>
                      <td data-label="Ingreso">{{ dateTime(e.admissionDate) }}</td>
                      <td data-label="Acción">
                        <a
                          class="cc-btn cc-btn--secondary cc-hit"
                          [routerLink]="['episodes', e.id]"
                          [attr.aria-label]="'Abrir expediente de ' + patientName(e.patientId)"
                        >
                          <cc-icon name="eye" />
                          Abrir expediente
                        </a>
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
  `,
})
export class CareHome {
  private readonly session = inject(SessionStore);

  protected readonly dateTime = formatDateTime;
  protected readonly canEpisodes = computed(() => this.session.can({ permissions: ['episodes:read'] }));
  protected readonly canPatients = computed(() => this.session.can({ permissions: ['patients:read'] }));
  protected readonly canTasks = computed(() => this.session.can({ permissions: ['tasks:read'] }));

  protected readonly episodes = httpResource<PaginaEpisodios>(() =>
    this.canEpisodes() ? { url: EPISODES_URL, params: { size: 100 } } : undefined,
  );
  // Los nombres son un complemento: si falta el permiso o falla, se muestra "Paciente #id".
  private readonly patients = httpResource<PaginaPacientes>(() =>
    this.canPatients() ? { url: PATIENTS_URL, params: { size: 100 } } : undefined,
  );

  protected readonly sorted = computed<Episodio[]>(() =>
    [...(this.episodes.hasValue() ? this.episodes.value().content : [])].sort(
      (a, b) => Number(b.status === 'ACTIVE') - Number(a.status === 'ACTIVE') || b.id - a.id,
    ),
  );

  private readonly names = computed(() => {
    const map = new Map<number, Paciente>();
    if (this.patients.hasValue()) for (const p of this.patients.value().content) map.set(p.id, p);
    return map;
  });

  protected patientName(id: number): string {
    const p = this.names().get(id);
    return p ? `${p.firstName} ${p.lastName}` : `Paciente #${id}`;
  }
}
