import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FieldTree, form, FormField, maxLength, required, submit, validate } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { Field, formatDate, formatDateTime, Icon, NoticeService, PaginaEpisodios, SessionStore } from '@cardiocare/shared';
import { EPISODES_URL, SBAR_SECTIONS, SbarKey, ShiftsApi } from '../data/shifts.api';

export const SBAR_MAX_LENGTH = 4000;

function saveErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa las 4 secciones SBAR: todas son obligatorias.';
    if (error.status === 403) return 'No tienes permiso para preparar entregas de turno.';
    if (error.status === 404) return 'El episodio no existe.';
  }
  return 'No se pudo registrar la entrega. Inténtalo de nuevo.';
}

/** Prepara una entrega de turno con las 4 secciones SBAR obligatorias (RF-13). */
@Component({
  selector: 'cc-handover-form',
  imports: [FormField, Field, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './handover-form.css',
  template: `
    <div class="cc-stack" [class.cc-card]="!embedded()">
      @if (!embedded()) {
        <header class="cc-toolbar">
          <h1 class="cc-title">Agregar entrega</h1>
        </header>
      }
      <form class="cc-stack" novalidate data-testid="handover-form" (submit)="onSubmit($event)">
      @if (episodes.hasValue() && activeEpisodes().length > 0) {
        <cc-field label="Episodio" inputId="ho-episode" [required]="true" [error]="error(f.episodeId)">
          <select id="ho-episode" class="cc-input" [formField]="f.episodeId" [attr.aria-invalid]="!!error(f.episodeId)">
            <option value="">Selecciona un episodio</option>
            @for (e of activeEpisodes(); track e.id) {
              <option [value]="'' + e.id">{{ e.patientName || 'Paciente sin nombre' }} · ingreso {{ dateTime(e.admissionDate) }}</option>
            }
          </select>
        </cc-field>

        @if (selectedEpisode(); as e) {
          <section class="preview" aria-labelledby="ho-preview-title" data-testid="episode-preview">
            <h3 class="preview__title" id="ho-preview-title">Confirma que es el paciente correcto</h3>
            <dl class="preview__grid">
              <div>
                <dt>Paciente</dt>
                <dd>{{ e.patientName || 'Sin información disponible' }}</dd>
              </div>
              <div>
                <dt>Documento</dt>
                <dd>{{ e.patientDocument || 'Sin información disponible' }}</dd>
              </div>
              <div>
                <dt>Nacimiento</dt>
                <dd>{{ e.patientBirthDate ? date(e.patientBirthDate) : 'Sin información disponible' }}</dd>
              </div>
              <div>
                <dt>Sexo</dt>
                <dd>{{ sexLabel(e.patientSex) }}</dd>
              </div>
              <div>
                <dt>Episodio</dt>
                <dd>#{{ e.id }} · Activo</dd>
              </div>
              <div>
                <dt>Ingreso</dt>
                <dd>{{ dateTime(e.admissionDate) }}</dd>
              </div>
            </dl>
          </section>
        }
      } @else {
        <cc-field label="Episodio (identificador)" inputId="ho-episode" [required]="true" [error]="error(f.episodeId)">
          <input
            id="ho-episode"
            class="cc-input"
            inputmode="numeric"
            autocomplete="off"
            [formField]="f.episodeId"
            [attr.aria-invalid]="!!error(f.episodeId)"
          />
        </cc-field>
      }

      @for (s of sections; track s.key) {
        <cc-field [label]="s.letter + ' — ' + s.title" [inputId]="'ho-' + s.key" [hint]="s.hint" [required]="true" [error]="error(f[s.key])">
          <textarea [id]="'ho-' + s.key" class="cc-input" rows="3" [formField]="f[s.key]" [attr.aria-invalid]="!!error(f[s.key])"></textarea>
        </cc-field>
      }

      @if (formError()) {
        <p class="cc-alert cc-alert--error" role="alert" data-testid="handover-error">{{ formError() }}</p>
      }

      <div class="cc-actions">
        <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="saving()">
          <cc-icon name="send" />
          {{ saving() ? 'Guardando…' : 'Registrar entrega' }}
        </button>
        @if (!embedded()) {
          <button class="cc-btn cc-btn--ghost cc-hit" type="button" (click)="onCancel()">
            <cc-icon name="x" />
            Cancelar
          </button>
        }
      </div>
      </form>
    </div>
  `,
})
export class HandoverForm {
  private readonly api = inject(ShiftsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notice = inject(NoticeService);
  private readonly session = inject(SessionStore);

  /** true = vive dentro de un modal (emite eventos); false = página suelta (navega). */
  readonly embedded = input(false);
  readonly saved = output<void>();
  readonly cancelled = output<void>();

  protected readonly sections = SBAR_SECTIONS;
  protected readonly dateTime = formatDateTime;
  protected readonly date = formatDate;

  protected sexLabel(value: string | null | undefined): string {
    if (!value) return 'Sin información disponible';
    const known: Record<string, string> = { F: 'Femenino', M: 'Masculino' };
    return known[value.toUpperCase()] ?? value;
  }

  // Con `episodes:read` se ofrece una lista; sin él (p. ej. enfermería) se pide el identificador.
  protected readonly episodes = httpResource<PaginaEpisodios>(() =>
    this.session.can({ permissions: ['episodes:read'] }) ? { url: EPISODES_URL, params: { size: 100 } } : undefined,
  );
  protected readonly activeEpisodes = computed(() =>
    this.episodes.hasValue() ? this.episodes.value().content.filter((e) => e.status === 'ACTIVE') : [],
  );

  protected readonly model = signal<Record<'episodeId' | SbarKey, string>>({
    episodeId: '',
    situation: '',
    background: '',
    assessment: '',
    recommendation: '',
  });
  protected readonly selectedEpisode = computed(() => {
    const id = Number(this.model().episodeId);
    return id ? this.activeEpisodes().find((e) => e.id === id) : undefined;
  });

  protected readonly f = form(this.model, (p) => {
    required(p.episodeId, { message: 'Indica el episodio.' });
    validate(p.episodeId, ({ value }) =>
      value().trim() !== '' && !/^[1-9]\d*$/.test(value().trim()) ? { kind: 'id', message: 'Debe ser un número entero positivo.' } : undefined,
    );
    for (const s of SBAR_SECTIONS) {
      required(p[s.key], { message: `Completa la sección ${s.title}.` });
      maxLength(p[s.key], SBAR_MAX_LENGTH, { message: `Máximo ${SBAR_MAX_LENGTH} caracteres.` });
      validate(p[s.key], ({ value }) => (value().trim() === '' ? { kind: 'blank', message: `Completa la sección ${s.title}.` } : undefined));
    }
  });

  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected error(field: FieldTree<string>): string | null {
    const state = field();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected onCancel(): void {
    if (this.embedded()) {
      this.cancelled.emit();
      return;
    }
    void this.router.navigate(['..'], { relativeTo: this.route });
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void submit(this.f, async () => {
      this.formError.set('');
      this.saving.set(true);
      try {
        const m = this.model();
        await new Promise<void>((resolve, reject) =>
          this.api
            .createHandover({
              episodeId: Number(m.episodeId.trim()),
              situation: m.situation.trim(),
              background: m.background.trim(),
              assessment: m.assessment.trim(),
              recommendation: m.recommendation.trim(),
            })
            .subscribe({ next: () => resolve(), error: reject }),
        );
        this.notice.show('Entrega registrada; queda pendiente de confirmación de recepción.', 'info');
        if (this.embedded()) {
          this.saved.emit();
        } else {
          await this.router.navigate(['..'], { relativeTo: this.route });
        }
      } catch (error) {
        this.formError.set(saveErrorMessage(error));
      } finally {
        this.saving.set(false);
      }
    });
  }
}
