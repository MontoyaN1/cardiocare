import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  Badge,
  BadgeTone,
  EstadoEpisodio,
  formatDate,
  formatDateTime,
  NoticeService,
  Paciente,
  PaginaEpisodios,
  SessionStore,
  State,
} from '@cardiocare/shared';
import { map } from 'rxjs';
import { EPISODES_URL, PATIENTS_URL, sexLabel } from '../data/clinical.api';
import { EpisodeForm } from './episode-form';

const STATUS: Record<EstadoEpisodio, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: 'Activo', tone: 'success' },
  CLOSED: { label: 'Cerrado', tone: 'neutral' },
};

@Component({
  selector: 'cc-patient-detail',
  imports: [RouterLink, Badge, State, EpisodeForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './patient-detail.css',
  template: `
    <section class="cc-stack">
      <a class="back cc-hit" routerLink="..">← Volver a pacientes</a>

      @if (patient.isLoading()) {
        <cc-state kind="loading" message="Cargando paciente…" />
      } @else if (notFound()) {
        <cc-state kind="empty" message="El paciente no existe o ya no está disponible." />
      } @else if (patient.error()) {
        <cc-state kind="error" message="No se pudo cargar el paciente." (retry)="patient.reload()" />
      } @else if (patient.hasValue()) {
        @let p = patient.value();
        <header class="cc-stack">
          <h1 class="cc-title">{{ p.firstName }} {{ p.lastName }}</h1>
          <dl class="facts cc-card">
            <div>
              <dt class="cc-muted">Documento</dt>
              <dd>{{ p.documentType }} {{ p.documentNumber }}</dd>
            </div>
            <div>
              <dt class="cc-muted">Nacimiento</dt>
              <dd>{{ date(p.birthDate) }}</dd>
            </div>
            <div>
              <dt class="cc-muted">Sexo</dt>
              <dd>{{ sex(p.sex) }}</dd>
            </div>
            <div>
              <dt class="cc-muted">Registrado</dt>
              <dd>{{ dateTime(p.createdAt) }}</dd>
            </div>
          </dl>
        </header>

        <section class="cc-stack" aria-labelledby="episodes-title">
          <div class="head cc-cluster">
            <h2 id="episodes-title" class="cc-title">Episodios</h2>
            @if (canCreateEpisode() && !creating()) {
              <button class="cc-btn cc-btn--primary cc-hit" type="button" (click)="creating.set(true)">Nuevo episodio</button>
            }
          </div>

          @if (creating()) {
            <cc-episode-form [patientId]="p.id" (created)="onEpisodeCreated()" (cancelled)="creating.set(false)" />
          }

          @if (episodes.isLoading()) {
            <cc-state kind="loading" message="Cargando episodios…" />
          } @else if (episodes.error()) {
            <cc-state kind="error" message="No se pudieron cargar los episodios." (retry)="episodes.reload()" />
          } @else if (episodes.hasValue()) {
            @if (episodes.value().content.length === 0) {
              <cc-state kind="empty" message="Este paciente aún no tiene episodios." />
            } @else {
              <div class="cc-table-wrap">
                <table class="cc-table">
                  <caption class="cc-visually-hidden">
                    Episodios del paciente
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Estado</th>
                      <th scope="col">Ingreso</th>
                      <th scope="col">Egreso</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (e of episodes.value().content; track e.id) {
                      <tr>
                        <td data-label="Estado"><cc-badge [tone]="status(e.status).tone">{{ status(e.status).label }}</cc-badge></td>
                        <td data-label="Ingreso">{{ dateTime(e.admissionDate) }}</td>
                        <td data-label="Egreso">{{ dateTime(e.dischargeDate) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          }
        </section>
      }
    </section>
  `,
})
export class PatientDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(SessionStore);
  private readonly notice = inject(NoticeService);

  protected readonly date = formatDate;
  protected readonly sex = sexLabel;
  protected readonly dateTime = formatDateTime;
  protected readonly creating = signal(false);
  protected readonly canCreateEpisode = computed(() => this.session.can({ permissions: ['episodes:write'] }));

  private readonly id = toSignal(this.route.paramMap.pipe(map((m) => Number(m.get('id')))), {
    initialValue: Number(this.route.snapshot.paramMap.get('id')),
  });

  protected readonly patient = httpResource<Paciente>(() => `${PATIENTS_URL}/${this.id()}`);
  protected readonly episodes = httpResource<PaginaEpisodios>(() => ({
    url: EPISODES_URL,
    params: { patientId: this.id(), size: 50 },
  }));

  protected readonly notFound = computed(() => {
    const error = this.patient.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });

  protected status(value: EstadoEpisodio) {
    return STATUS[value] ?? { label: value, tone: 'neutral' as const };
  }

  protected onEpisodeCreated(): void {
    this.creating.set(false);
    this.notice.show('Episodio creado.', 'info');
    this.episodes.reload();
  }
}
