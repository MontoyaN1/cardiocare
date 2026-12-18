import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { AiBorrador, AiSeccion, Badge, formatDateTime, Icon, NoticeService } from '@cardiocare/shared';
import { CareApi, sourceLabel } from '../data/care.api';

type Review = 'pending' | 'accepted';

function requestErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 403) return 'No tienes permiso para solicitar borradores de IA.';
    if (error.status === 404) return 'El episodio ya no existe.';
  }
  return 'No se pudo solicitar el borrador. Inténtalo de nuevo.';
}

/**
 * Borrador de resumen de CardioCare AI (RF-16). Siempre pendiente de revisión humana.
 * Aceptar/corregir/descartar registran la decisión en el backend (trazabilidad) pero
 * jamás crean una nota clínica. Si la IA no está disponible, el resto sigue (RNF-12).
 */
@Component({
  selector: 'cc-ai-draft',
  imports: [Badge, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './ai-draft.css',
  template: `
    <section class="cc-stack" aria-labelledby="ai-title">
      <div class="cc-toolbar">
        @if (showTitle()) {
          <h2 id="ai-title" class="cc-title">Resumen IA</h2>
        } @else {
          <span class="cc-visually-hidden" id="ai-title">Resumen IA</span>
        }
        <button class="cc-btn cc-btn--secondary cc-hit" type="button" [disabled]="loading()" (click)="generate()">
          <cc-icon name="sparkles" />
          {{ loading() ? 'Generando…' : draft() ? 'Regenerar' : 'Generar' }}
        </button>
      </div>
      <a class="cc-help-link" href="/documentacion#ia">¿Qué hace CardioCare AI?</a>

      @if (failure()) {
        <p class="cc-alert cc-alert--error" role="alert" data-testid="ai-error">{{ failure() }}</p>
      }

      @if (draft(); as d) {
        @if (d.status === 'UNAVAILABLE') {
          <p class="cc-alert cc-alert--warning" role="status" data-testid="ai-unavailable">
            IA no disponible. El seguimiento sigue activo; resume en notas si lo necesitas.
          </p>
        } @else {
          <article class="draft cc-card cc-stack" data-testid="ai-draft">
            <p class="cc-cluster">
              <cc-badge tone="warning" data-testid="ai-marker">
                {{ review() === 'accepted' ? 'IA · revisado' : 'IA · pendiente' }}
              </cc-badge>
              <span class="meta cc-muted">{{ d.generator ?? 'generador desconocido' }} · {{ dateTime(d.createdAt) }}</span>
            </p>

            @for (section of sections(); track $index; let si = $index) {
              <section class="cc-stack" [attr.aria-label]="section.title">
                <h3 class="cc-title">{{ section.title }}</h3>
                @if (section.items.length === 0) {
                  <p class="cc-muted">Sin información disponible.</p>
                } @else {
                  <ul class="items">
                    @for (item of section.items; track $index; let ii = $index) {
                      <li class="item">
                        @if (editing()) {
                          <textarea
                            class="cc-input"
                            rows="2"
                            [value]="item.text"
                            [attr.aria-label]="'Corregir: ' + original(si, ii)"
                            (input)="setText(si, ii, $any($event.target).value)"
                          ></textarea>
                        } @else {
                          <span class="text">{{ item.text }}</span>
                          @if (item.text !== original(si, ii)) {
                            <cc-badge tone="info">Corregido</cc-badge>
                          }
                        }
                        <span class="source cc-muted">Fuente: {{ source(item.source.table) }} #{{ item.source.id }}</span>
                      </li>
                    }
                  </ul>
                }
              </section>
            }

            @if (review() === 'accepted') {
              <p class="cc-alert cc-align-center" role="status" data-testid="ai-accepted">
                Aceptado aquí · no se guardó. Redáctalo en Notas si hace falta.
              </p>
            }

            <div class="cc-actions">
              @if (editing()) {
                <button class="cc-btn cc-btn--primary cc-hit" type="button" (click)="editing.set(false)">
                  <cc-icon name="check" />
                  Listo
                </button>
              } @else {
                @if (review() === 'pending') {
                  <button class="cc-btn cc-btn--primary cc-hit" type="button" (click)="accept()">
                    <cc-icon name="check" />
                    Aceptar
                  </button>
                }
                <button class="cc-btn cc-hit" type="button" (click)="editing.set(true)">Corregir</button>
                <button class="cc-btn cc-btn--ghost cc-hit" type="button" (click)="discard()">
                  <cc-icon name="x" />
                  Descartar
                </button>
              }
            </div>
          </article>
        }
      }
    </section>
  `,
})
export class AiDraft {
  private readonly api = inject(CareApi);
  private readonly notice = inject(NoticeService);

  readonly episodeId = input.required<number>();
  readonly showTitle = input(true);

  protected readonly dateTime = formatDateTime;
  protected readonly source = sourceLabel;

  protected readonly loading = signal(false);
  protected readonly failure = signal('');
  protected readonly draft = signal<AiBorrador | null>(null);
  /** Copia de trabajo (la persona puede corregir textos; las fuentes no cambian). */
  protected readonly sections = signal<AiSeccion[]>([]);
  protected readonly review = signal<Review>('pending');
  protected readonly editing = signal(false);
  /** True si la persona editó textos antes de aceptar (decisión CORRECTED en el backend). */
  protected readonly wasCorrected = signal(false);

  protected readonly originals = computed(() => this.draft()?.sections ?? []);

  protected original(section: number, item: number): string {
    return this.originals()[section]?.items[item]?.text ?? '';
  }

  protected generate(): void {
    this.loading.set(true);
    this.failure.set('');
    this.api.requestSummary(this.episodeId()).subscribe({
      next: (draft) => {
        this.draft.set(draft);
        this.sections.set(draft.status === 'OK' ? (draft.sections ?? []).map((s) => ({ ...s, items: s.items.map((i) => ({ ...i })) })) : []);
        this.review.set('pending');
        this.editing.set(false);
        this.wasCorrected.set(false);
        this.loading.set(false);
      },
      error: (error) => {
        this.failure.set(requestErrorMessage(error));
        this.loading.set(false);
      },
    });
  }

  protected setText(section: number, item: number, text: string): void {
    this.wasCorrected.set(true);
    this.sections.update((all) =>
      all.map((s, si) => (si !== section ? s : { ...s, items: s.items.map((i, ii) => (ii === item ? { ...i, text } : i)) })),
    );
  }

  protected accept(): void {
    const ep = this.episodeId();
    const decision = this.wasCorrected() ? 'CORRECTED' : 'ACCEPTED';
    this.api.reviewAiDraft(ep, decision).subscribe({
      next: () => {
        this.review.set('accepted');
        this.notice.show(
          decision === 'CORRECTED'
            ? 'Corrección registrada (no se guardó como nota).'
            : 'Borrador aceptado en pantalla (no se guardó como nota).',
          'info',
        );
      },
      error: () => this.notice.show('No se pudo registrar la revisión.', 'error'),
    });
  }

  protected discard(): void {
    const ep = this.episodeId();
    this.api.reviewAiDraft(ep, 'DISCARDED').subscribe({
      next: () => {
        this.draft.set(null);
        this.sections.set([]);
        this.review.set('pending');
        this.editing.set(false);
        this.wasCorrected.set(false);
        this.notice.show('Borrador descartado.', 'info');
      },
      error: () => this.notice.show('No se pudo registrar el descarte.', 'error'),
    });
  }
}
