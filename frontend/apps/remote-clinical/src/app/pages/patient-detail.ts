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
  Icon,
  NoticeService,
  Paciente,
  PaginaEpisodios,
  SessionStore,
  State,
} from '@cardiocare/shared';
import { map } from 'rxjs';
import { ClinicalApi, EPISODES_URL, PATIENTS_URL, sexLabel } from '../data/clinical.api';
import { DischargeForm } from './discharge-form';
import { EpisodeForm } from './episode-form';

const STATUS: Record<EstadoEpisodio, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: 'Activo', tone: 'success' },
  CLOSED: { label: 'Cerrado', tone: 'neutral' },
};

@Component({
  selector: 'cc-patient-detail',
  imports: [RouterLink, Badge, State, EpisodeForm, DischargeForm, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './patient-detail.css',
  host: { '(document:keydown.escape)': 'closeOverlays()' },
  template: `
    <section class="cc-stack">
      <a class="cc-back cc-btn cc-btn--ghost cc-hit" routerLink=".." data-testid="patient-back">
        <cc-icon name="back" />
        Volver
      </a>

      @if (patient.isLoading()) {
        <cc-state kind="loading" message="Cargando paciente…" />
      } @else if (notFound()) {
        <cc-state kind="empty" message="El paciente no existe o ya no está disponible." />
      } @else if (patient.error()) {
        <cc-state kind="error" message="No se pudo cargar el paciente." (retry)="patient.reload()" />
      } @else if (patient.hasValue()) {
        @let p = patient.value();
        <header class="cc-card cc-stack">
          <div class="cc-toolbar">
            <h1 class="cc-title">{{ p.firstName }} {{ p.lastName }}</h1>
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
        </header>

        <section class="cc-card cc-stack" aria-labelledby="episodes-title">
          <div class="cc-toolbar">
            <h2 id="episodes-title" class="cc-title">Episodios</h2>
            @if (canCreateEpisode()) {
              <button class="cc-btn cc-btn--primary cc-hit" type="button" (click)="creating.set(true)">
                <cc-icon name="plus" />
                Agregar episodio
              </button>
            }
          </div>
          <div class="cc-cluster">
            <a class="cc-help-link" href="/documentacion#clinico">Pacientes y episodios</a>
            @if (canDischarge()) {
              <a class="cc-help-link" href="/documentacion#alta">¿Qué es el alta demostrativa?</a>
            }
          </div>

          @if (episodes.isLoading() && !episodes.hasValue()) {
            <cc-state kind="loading" message="Cargando episodios…" />
          } @else if (episodes.error()) {
            <cc-state kind="error" message="No se pudieron cargar los episodios." (retry)="episodes.reload()" />
          } @else if (episodes.hasValue()) {
            @if (episodes.value().content.length === 0) {
              <cc-state kind="empty" message="Este paciente aún no tiene episodios." />
            } @else {
              <div class="cc-table-wrap">
                <table class="cc-table">
                  <caption class="cc-visually-hidden">Episodios del paciente</caption>
                  <thead>
                    <tr>
                      <th scope="col">Estado</th>
                      <th scope="col">Ingreso</th>
                      <th scope="col">Egreso</th>
                      @if (showActions()) {
                        <th scope="col">Acciones</th>
                      }
                    </tr>
                  </thead>
                  <tbody>
                    @for (e of episodes.value().content; track e.id) {
                      <tr>
                        <td data-label="Estado"><cc-badge [tone]="status(e.status).tone">{{ status(e.status).label }}</cc-badge></td>
                        <td data-label="Ingreso">{{ dateTime(e.admissionDate) }}</td>
                        <td data-label="Egreso">{{ dateTime(e.dischargeDate) }}</td>
                        @if (showActions()) {
                          <td data-label="Acciones">
                            @if (e.status === 'ACTIVE') {
                              <div class="cc-cluster">
                                @if (canDischarge()) {
                                  <button
                                    class="cc-btn cc-btn--secondary cc-hit"
                                    type="button"
                                    (click)="discharging.set(e.id)"
                                    [attr.aria-label]="'Registrar alta del episodio ' + e.id"
                                  >
                                    <cc-icon name="check" />
                                    Alta
                                  </button>
                                }
                                @if (canCreateEpisode()) {
                                  <button
                                    class="cc-btn cc-btn--danger cc-hit"
                                    type="button"
                                    (click)="deleting.set(e.id)"
                                    [attr.aria-label]="'Eliminar episodio ' + e.id"
                                    data-testid="episode-delete"
                                  >
                                    <cc-icon name="trash" />
                                    Eliminar
                                  </button>
                                }
                              </div>
                            }
                          </td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          }
        </section>

        @if (creating()) {
          <div class="cc-modal-backdrop" (click)="creating.set(false)">
            <div
              class="cc-modal cc-card cc-stack"
              role="dialog"
              aria-modal="true"
              aria-labelledby="episode-create-title"
              data-testid="episode-create"
              (click)="$event.stopPropagation()"
            >
              <div class="cc-toolbar">
                <h2 class="cc-title" id="episode-create-title">Agregar episodio</h2>
                <button type="button" class="cc-btn cc-btn--ghost cc-btn--icon cc-hit" (click)="creating.set(false)" aria-label="Cerrar">
                  <cc-icon name="x" />
                </button>
              </div>
              <cc-episode-form [patientId]="p.id" (created)="onEpisodeCreated()" (cancelled)="creating.set(false)" />
            </div>
          </div>
        }

        @if (dischargeTarget(); as target) {
          <div class="cc-modal-backdrop" (click)="discharging.set(null)">
            <div
              class="cc-modal cc-modal--wide cc-card cc-stack"
              role="dialog"
              aria-modal="true"
              aria-labelledby="discharge-title"
              data-testid="discharge-create"
              (click)="$event.stopPropagation()"
            >
              <div class="cc-toolbar">
                <h2 class="cc-title" id="discharge-title">Alta · #{{ target.id }}</h2>
                <button type="button" class="cc-btn cc-btn--ghost cc-btn--icon cc-hit" (click)="discharging.set(null)" aria-label="Cerrar">
                  <cc-icon name="x" />
                </button>
              </div>
              <cc-discharge-form
                [episodeId]="target.id"
                [admissionDate]="target.admissionDate"
                (discharged)="onDischarged()"
                (stale)="episodes.reload()"
                (cancelled)="discharging.set(null)"
              />
            </div>
          </div>
        }

        @if (deleteTarget(); as target) {
          <div class="cc-modal-backdrop" (click)="closeDelete()">
            <div
              class="cc-modal cc-modal--confirm cc-card cc-stack"
              role="dialog"
              aria-modal="true"
              aria-labelledby="episode-delete-title"
              data-testid="episode-delete-confirm"
              (click)="$event.stopPropagation()"
            >
              <h2 class="cc-title" id="episode-delete-title">¿Eliminar este episodio?</h2>
              <p class="cc-prose">
                ¿Estás seguro de eliminar este episodio? Esta acción es irreversible.
              </p>
              @if (deleteError()) {
                <p class="cc-error" data-testid="episode-delete-error" role="alert">{{ deleteError() }}</p>
              }
              <div class="confirm-actions">
                <button
                  type="button"
                  class="cc-btn cc-btn--ghost cc-hit"
                  [disabled]="deletingBusy()"
                  (click)="closeDelete()"
                  data-testid="episode-delete-cancel"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  class="cc-btn cc-btn--danger cc-hit"
                  [disabled]="deletingBusy() || target.status !== 'ACTIVE'"
                  (click)="confirmDelete()"
                  data-testid="episode-delete-confirm-btn"
                >
                  <cc-icon name="trash" />
                  Eliminar
                </button>
              </div>
            </div>
          </div>
        }
      }
    </section>
  `,
})
export class PatientDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(SessionStore);
  private readonly notice = inject(NoticeService);
  private readonly api = inject(ClinicalApi);

  protected readonly date = formatDate;
  protected readonly sex = sexLabel;
  protected readonly dateTime = formatDateTime;
  protected readonly creating = signal(false);
  protected readonly canCreateEpisode = computed(() => this.session.can({ permissions: ['episodes:write'] }));
  protected readonly canDischarge = computed(() => this.session.can({ permissions: ['episodes:discharge'] }));
  protected readonly showActions = computed(() => this.canCreateEpisode() || this.canDischarge());
  protected readonly discharging = signal<number | null>(null);
  protected readonly deleting = signal<number | null>(null);
  protected readonly deletingBusy = signal(false);
  protected readonly deleteError = signal('');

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

  /** Episodio con alta en curso; si ya no está activo (otro usuario lo cerró) el formulario conserva su mensaje. */
  protected readonly dischargeTarget = computed(() => {
    const id = this.discharging();
    if (id === null || !this.canDischarge() || !this.episodes.hasValue()) return undefined;
    return this.episodes.value().content.find((e) => e.id === id);
  });

  /** Episodio a eliminar; si otro usuario lo cerró, el diálogo conserva su mensaje de error. */
  protected readonly deleteTarget = computed(() => {
    const id = this.deleting();
    if (id === null || !this.canCreateEpisode() || !this.episodes.hasValue()) return undefined;
    return this.episodes.value().content.find((e) => e.id === id);
  });

  protected status(value: EstadoEpisodio) {
    return STATUS[value] ?? { label: value, tone: 'neutral' as const };
  }

  protected onDischarged(): void {
    this.discharging.set(null);
    this.notice.show('Alta registrada: el episodio quedó cerrado.', 'info');
    this.episodes.reload();
  }

  protected onEpisodeCreated(): void {
    this.creating.set(false);
    this.notice.show('Episodio creado.', 'info');
    this.episodes.reload();
  }

  protected closeDelete(): void {
    if (this.deletingBusy()) return;
    this.deleting.set(null);
    this.deleteError.set('');
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || target.status !== 'ACTIVE' || this.deletingBusy() || !this.canCreateEpisode()) return;
    this.deletingBusy.set(true);
    this.deleteError.set('');
    this.api.deleteEpisode(target.id).subscribe({
      next: () => {
        this.deletingBusy.set(false);
        this.deleting.set(null);
        this.notice.show('Episodio eliminado.', 'info');
        this.episodes.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.deletingBusy.set(false);
        if (err.status === 409) {
          this.deleteError.set('El episodio ya está cerrado y no puede eliminarse.');
          this.episodes.reload();
          return;
        }
        if (err.status === 404) {
          this.deleteError.set('El episodio ya no existe.');
          this.episodes.reload();
          return;
        }
        if (err.status === 403) {
          this.deleteError.set('Tu rol no puede eliminar episodios.');
          return;
        }
        this.deleteError.set('No se pudo eliminar el episodio.');
      },
    });
  }

  protected closeOverlays(): void {
    this.creating.set(false);
    this.discharging.set(null);
    this.closeDelete();
  }
}
