import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { form, FormField, maxLength, required, submit, validate } from '@angular/forms/signals';
import { Field, formatDateTime, Icon, NoticeService, Nota, PaginaNotas, SessionStore, State } from '@cardiocare/shared';
import { CareApi, NOTES_URL } from '../data/care.api';

export const NOTE_MAX_LENGTH = 4000;

function saveErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa el contenido de la nota.';
    if (error.status === 403) return 'No tienes permiso para registrar notas.';
    if (error.status === 404) return 'El episodio ya no existe.';
  }
  return 'No se pudo guardar la nota. Inténtalo de nuevo.';
}

/**
 * Notas de evolución: solo se agregan (append-only). No hay edición ni borrado en la UI ni en el
 * contrato; una corrección se registra como una nota nueva.
 */
@Component({
  selector: 'cc-notes-section',
  imports: [FormField, Field, State, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './section.css',
  template: `
    <section class="cc-stack" [attr.aria-labelledby]="showTitle() ? 'notes-title' : null" [attr.aria-label]="showTitle() ? null : 'Notas'">
      @if (showTitle()) {
        <h2 id="notes-title" class="cc-title">Notas</h2>
      }

      @if (canWrite() && !closed()) {
        <form
          class="register cc-stack"
          [class.cc-card]="showTitle()"
          novalidate
          (submit)="onSubmit($event)"
          aria-label="Agregar nota"
        >
          <cc-field label="Nueva nota" inputId="note-content" [required]="true" [error]="error()" [hint]="'Append-only: la corrección es una nota nueva.'">
            <textarea
              id="note-content"
              class="cc-input"
              rows="4"
              [formField]="f.content"
              [attr.aria-invalid]="!!error()"
            ></textarea>
          </cc-field>
          @if (formError()) {
            <p class="cc-alert cc-alert--error" role="alert" data-testid="note-error">{{ formError() }}</p>
          }
          <div class="cc-actions">
            <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="saving()">
              <cc-icon name="plus" />
              {{ saving() ? 'Guardando…' : 'Agregar' }}
            </button>
          </div>
        </form>
      } @else if (closed()) {
        <p class="cc-muted">Episodio cerrado: sin nuevas notas.</p>
      }

      @if (notes.isLoading()) {
        <cc-state kind="loading" message="Cargando notas…" />
      } @else if (notes.error()) {
        <cc-state kind="error" message="No se pudieron cargar las notas." (retry)="notes.reload()" />
      } @else if (notes.hasValue()) {
        @if (sorted().length === 0) {
          <cc-state kind="empty" message="Aún no hay notas de evolución." />
        } @else {
          <ul class="notes">
            @for (n of sorted(); track n.id) {
              <li class="cc-card cc-stack">
                <p class="note">{{ n.content }}</p>
                <p class="meta cc-muted">{{ dateTime(n.createdAt) }} · Profesional #{{ n.professionalId }}</p>
              </li>
            }
          </ul>
          @if (notes.value().totalElements > notes.value().content.length) {
            <p class="cc-muted">Se muestran las primeras {{ notes.value().content.length }} de {{ notes.value().totalElements }} notas.</p>
          }
        }
      }
    </section>
  `,
})
export class NotesSection {
  private readonly api = inject(CareApi);
  private readonly notice = inject(NoticeService);
  private readonly session = inject(SessionStore);

  readonly episodeId = input.required<number>();
  readonly closed = input(false);
  readonly showTitle = input(true);

  protected readonly dateTime = formatDateTime;
  protected readonly canWrite = computed(() => this.session.can({ permissions: ['notes:write'] }));

  protected readonly notes = httpResource<PaginaNotas>(() => ({
    url: NOTES_URL,
    params: { episodeId: this.episodeId(), size: 50 },
  }));

  protected readonly sorted = computed<Nota[]>(() =>
    [...(this.notes.hasValue() ? this.notes.value().content : [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
  );

  protected readonly model = signal({ content: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.content, { message: 'Escribe el contenido de la nota.' });
    validate(p.content, ({ value }) => (value().trim() === '' ? { kind: 'blank', message: 'Escribe el contenido de la nota.' } : undefined));
    maxLength(p.content, NOTE_MAX_LENGTH, { message: `Máximo ${NOTE_MAX_LENGTH} caracteres.` });
  });

  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected error(): string | null {
    const state = this.f.content();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void submit(this.f, async () => {
      this.formError.set('');
      this.saving.set(true);
      try {
        await new Promise<void>((resolve, reject) =>
          this.api.createNote({ episodeId: this.episodeId(), content: this.model().content.trim() }).subscribe({ next: () => resolve(), error: reject }),
        );
        this.notice.show('Nota agregada.', 'info');
        this.f().reset({ content: '' });
        this.notes.reload();
      } catch (error) {
        this.formError.set(saveErrorMessage(error));
      } finally {
        this.saving.set(false);
      }
    });
  }
}
