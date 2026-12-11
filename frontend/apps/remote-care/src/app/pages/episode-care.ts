import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Badge, formatDateTime, Paciente, PaginaEpisodios, SessionStore, State } from '@cardiocare/shared';
import { map } from 'rxjs';
import { AiDraft } from '../components/ai-draft';
import { NotesSection } from '../components/notes-section';
import { TaskPanel } from '../components/task-panel';
import { VitalsSection } from '../components/vitals-section';
import { EPISODES_URL, PATIENTS_URL } from '../data/care.api';

/** Seguimiento de un episodio: signos vitales, notas y actividades según los permisos de la sesión. */
@Component({
  selector: 'cc-episode-care',
  imports: [RouterLink, Badge, State, AiDraft, VitalsSection, NotesSection, TaskPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './episode-care.css',
  template: `
    <section class="cc-stack">
      <a class="back cc-hit" routerLink="..">← Volver al seguimiento</a>

      @if (!validId()) {
        <cc-state kind="empty" message="El episodio no es válido." />
      } @else {
        <header class="cc-stack">
          <h1 class="cc-title">{{ title() }}</h1>
          @if (episode(); as e) {
            <p class="cc-cluster">
              <cc-badge [tone]="closed() ? 'neutral' : 'success'">{{ closed() ? 'Cerrado' : 'Activo' }}</cc-badge>
              <span class="cc-muted">Ingreso: {{ dateTime(e.admissionDate) }}</span>
            </p>
          }
        </header>

        @if (canVitals()) {
          <cc-vitals-section [episodeId]="id()" [closed]="closed()" />
        }
        @if (canNotes()) {
          <cc-notes-section [episodeId]="id()" [closed]="closed()" />
        }
        @if (canTasks()) {
          <cc-task-panel [episodeId]="id()" [closed]="closed()" />
        }
        @if (canAi()) {
          <cc-ai-draft [episodeId]="id()" />
        }
        @if (!canVitals() && !canNotes() && !canTasks() && !canAi()) {
          <p class="cc-alert cc-alert--warning" role="status">Tu rol no tiene acceso a ninguna sección del seguimiento.</p>
        }
      }
    </section>
  `,
})
export class EpisodeCare {
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(SessionStore);

  protected readonly dateTime = formatDateTime;
  protected readonly id = toSignal(this.route.paramMap.pipe(map((m) => Number(m.get('id')))), {
    initialValue: Number(this.route.snapshot.paramMap.get('id')),
  });
  protected readonly validId = computed(() => Number.isInteger(this.id()) && this.id() > 0);

  protected readonly canVitals = computed(() => this.session.can({ permissions: ['vitals:read'] }));
  protected readonly canNotes = computed(() => this.session.can({ permissions: ['notes:read'] }));
  protected readonly canTasks = computed(() => this.session.can({ permissions: ['tasks:read'] }));
  protected readonly canAi = computed(() => this.session.can({ permissions: ['ai:read'] }));
  private readonly canEpisodes = computed(() => this.session.can({ permissions: ['episodes:read'] }));
  private readonly canPatients = computed(() => this.session.can({ permissions: ['patients:read'] }));

  // Complementos opcionales: sin permiso (o si fallan) el episodio se identifica solo por su número.
  private readonly episodes = httpResource<PaginaEpisodios>(() => (this.canEpisodes() && this.validId() ? { url: EPISODES_URL, params: { size: 100 } } : undefined));
  protected readonly episode = computed(() => (this.episodes.hasValue() ? this.episodes.value().content.find((e) => e.id === this.id()) : undefined));
  protected readonly closed = computed(() => this.episode()?.status === 'CLOSED');

  private readonly patient = httpResource<Paciente>(() => {
    const e = this.episode();
    return e && this.canPatients() ? `${PATIENTS_URL}/${e.patientId}` : undefined;
  });

  protected readonly title = computed(() =>
    this.patient.hasValue() ? `${this.patient.value().firstName} ${this.patient.value().lastName}` : `Episodio #${this.id()}`,
  );
}
