import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Badge, formatDateTime, Icon, Paciente, PaginaEpisodios, SessionStore, State } from '@cardiocare/shared';
import { map } from 'rxjs';
import { AiDraft } from '../components/ai-draft';
import { NotesSection } from '../components/notes-section';
import { TaskPanel } from '../components/task-panel';
import { VitalsSection } from '../components/vitals-section';
import { EPISODES_URL, PATIENTS_URL } from '../data/care.api';

type CareTab = 'vitals' | 'notes' | 'tasks' | 'ai';

/** Seguimiento de un episodio: una sección a la vez (pestañas), cabecera clara. */
@Component({
  selector: 'cc-episode-care',
  imports: [RouterLink, Badge, State, AiDraft, VitalsSection, NotesSection, TaskPanel, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './episode-care.css',
  template: `
    <section class="cc-stack">
      <a class="cc-back cc-btn cc-btn--ghost cc-hit" routerLink=".." data-testid="episode-back">
        <cc-icon name="back" />
        Volver
      </a>

      @if (!validId()) {
        <cc-state kind="empty" message="El episodio no es válido." />
      } @else {
        <header class="cc-card dossier" data-testid="episode-dossier">
          <div class="cc-toolbar">
            <div class="dossier__lead">
              <h1 class="cc-title">{{ title() }}</h1>
              @if (!title().startsWith('Episodio')) {
                <p class="cc-muted">Episodio #{{ id() }}</p>
              }
            </div>
            <div class="dossier__meta cc-cluster">
              <cc-badge [tone]="closed() ? 'neutral' : 'success'">{{ closed() ? 'Cerrado' : 'Activo' }}</cc-badge>
              <a class="cc-help-link" href="/documentacion#cuidado">¿Cómo funciona Cuidado?</a>
            </div>
          </div>
          <dl class="summary">
            <div class="summary__item">
              <dt>Ingreso</dt>
              <dd>{{ episode() ? dateTime(episode()!.admissionDate) : 'Sin información disponible' }}</dd>
            </div>
            <div class="summary__item">
              <dt>Registro</dt>
              <dd>{{ closed() ? 'Solo consulta' : 'Se puede registrar' }}</dd>
            </div>
          </dl>
        </header>

        @if (tabs().length === 0) {
          <p class="cc-alert cc-alert--warning" role="status">Sin acceso a secciones de seguimiento.</p>
        } @else {
          <div class="cc-card cc-stack panel">
            <nav class="tabs" aria-label="Secciones del episodio" data-testid="episode-tabs">
              @for (t of tabs(); track t.id) {
                <button
                  type="button"
                  class="tab cc-hit"
                  [class.is-active]="tab() === t.id"
                  [attr.aria-current]="tab() === t.id ? 'page' : null"
                  (click)="tab.set(t.id)"
                >
                  <cc-icon [name]="t.icon" />
                  {{ t.label }}
                </button>
              }
            </nav>

            <div
              class="panel__body cc-stack"
              [attr.data-testid]="'episode-panel-' + tab()"
              [attr.aria-label]="activeTab()?.label"
            >
              @switch (tab()) {
                @case ('vitals') {
                  <cc-vitals-section [episodeId]="id()" [closed]="closed()" [showTitle]="false" />
                }
                @case ('notes') {
                  <cc-notes-section [episodeId]="id()" [closed]="closed()" [showTitle]="false" />
                }
                @case ('tasks') {
                  <cc-task-panel [episodeId]="id()" [closed]="closed()" [showTitle]="false" />
                }
                @case ('ai') {
                  <cc-ai-draft [episodeId]="id()" [showTitle]="false" />
                }
              }
            </div>
          </div>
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

  protected readonly tabs = computed(() => {
    const items: { id: CareTab; label: string; icon: 'heart' | 'clipboard' | 'clinical' | 'sparkles' }[] = [];
    if (this.canVitals()) items.push({ id: 'vitals', label: 'Vitales', icon: 'heart' });
    if (this.canNotes()) items.push({ id: 'notes', label: 'Notas', icon: 'clinical' });
    if (this.canTasks()) items.push({ id: 'tasks', label: 'Actividades', icon: 'clipboard' });
    if (this.canAi()) items.push({ id: 'ai', label: 'Resumen IA', icon: 'sparkles' });
    return items;
  });

  protected readonly tab = signal<CareTab>('vitals');
  protected readonly activeTab = computed(() => this.tabs().find((t) => t.id === this.tab()));

  private readonly episodes = httpResource<PaginaEpisodios>(() =>
    this.canEpisodes() && this.validId() ? { url: EPISODES_URL, params: { size: 100 } } : undefined,
  );
  protected readonly episode = computed(() =>
    this.episodes.hasValue() ? this.episodes.value().content.find((e) => e.id === this.id()) : undefined,
  );
  protected readonly closed = computed(() => this.episode()?.status === 'CLOSED');

  private readonly patient = httpResource<Paciente>(() => {
    const e = this.episode();
    return e && this.canPatients() ? `${PATIENTS_URL}/${e.patientId}` : undefined;
  });

  protected readonly title = computed(() =>
    this.patient.hasValue() ? `${this.patient.value().firstName} ${this.patient.value().lastName}` : `Episodio #${this.id()}`,
  );

  constructor() {
    effect(() => {
      const available = this.tabs();
      if (available.length === 0) return;
      if (!available.some((t) => t.id === this.tab())) this.tab.set(available[0].id);
    });
  }
}
