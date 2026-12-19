import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { form, FormField, maxLength, submit, validate } from '@angular/forms/signals';
import { Badge, Field, formatDateTime, Icon, NoticeService, Nota, PaginaNotas, roleLabel, SessionStore, State } from '@cardiocare/shared';
import { CareApi, NOTES_URL } from '../data/care.api';
import { CareModal } from './care-modal';
import { ConfirmDialog, REASON_MAX } from './confirm-dialog';
import { recordState } from './record-state';

export const NOTE_MAX_LENGTH = 4000;

function saveErrorMessage(error: unknown, editing: boolean): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'Revisa el contenido de la nota.';
    if (error.status === 403) return editing ? 'Solo quien escribió la nota puede corregirla.' : 'No tienes permiso para registrar notas.';
    if (error.status === 404) return editing ? 'La nota ya no existe.' : 'El episodio ya no existe.';
    if (error.status === 409) return 'El episodio está cerrado o la nota fue anulada.';
  }
  return 'No se pudo guardar la nota. Inténtalo de nuevo.';
}

function annulErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 403) return 'Solo quien escribió la nota puede anularla.';
    if (error.status === 404) return 'La nota ya no existe.';
    if (error.status === 409) return 'El episodio está cerrado o la nota ya estaba anulada.';
  }
  return 'No se pudo anular la nota. Inténtalo de nuevo.';
}

/**
 * Notas de evolución. Nunca se borran: corregir guarda la versión anterior y anular deja la nota
 * marcada con motivo (trazabilidad).
 */
@Component({
  selector: 'cc-notes-section',
  imports: [FormField, Field, State, Icon, Badge, CareModal, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './section.css',
  template: `
    <section class="cc-stack" [attr.aria-labelledby]="showTitle() ? 'notes-title' : null" [attr.aria-label]="showTitle() ? null : 'Notas'">
      <div class="cc-toolbar">
        @if (showTitle()) {
          <h2 id="notes-title" class="cc-title">Notas</h2>
        } @else {
          <h3 class="cc-title">Notas de evolución</h3>
        }
        @if (canWrite() && !closed()) {
          <button type="button" class="cc-btn cc-btn--primary cc-hit" data-testid="note-add" (click)="openCreate()">
            <cc-icon name="plus" />
            Agregar nota
          </button>
        }
      </div>
      @if (closed()) {
        <p class="cc-muted">Episodio cerrado: no se agregan ni modifican notas.</p>
      }

      @if (notes.isLoading() && !notes.hasValue()) {
        <cc-state kind="loading" message="Cargando notas…" />
      } @else if (notes.error()) {
        <cc-state kind="error" message="No se pudieron cargar las notas." (retry)="notes.reload()" />
      } @else if (notes.hasValue()) {
        @if (sorted().length === 0) {
          <cc-state kind="empty" message="Aún no hay notas de evolución." />
        } @else {
          <div class="cc-table-wrap">
            <table class="cc-table" data-testid="notes-table">
              <caption class="cc-visually-hidden">
                Notas de evolución, de la más reciente a la más antigua
              </caption>
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Nota</th>
                  <th scope="col">Profesional</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (n of sorted(); track n.id) {
                  <tr [attr.data-annulled]="n.annulledAt ? 'true' : null">
                    <td data-label="Fecha">{{ dateTime(n.createdAt) }}</td>
                    <td data-label="Nota" class="note-cell"><span class="note-preview">{{ n.content }}</span></td>
                    <td data-label="Profesional">{{ n.professionalName || 'Profesional no disponible' }}</td>
                    <td data-label="Estado">
                      @let st = state(n);
                      <cc-badge [tone]="st.tone">{{ st.label }}</cc-badge>
                    </td>
                    <td data-label="Acciones">
                      <span class="row-actions">
                        <button
                          type="button"
                          class="cc-btn cc-btn--ghost cc-btn--icon cc-hit"
                          title="Ver"
                          [attr.aria-label]="'Ver nota del ' + dateTime(n.createdAt)"
                          data-testid="note-view"
                          (click)="viewing.set(n)"
                        >
                          <cc-icon name="eye" />
                        </button>
                        @if (canModify(n)) {
                          <button
                            type="button"
                            class="cc-btn cc-btn--ghost cc-btn--icon cc-hit"
                            title="Corregir"
                            [attr.aria-label]="'Corregir nota del ' + dateTime(n.createdAt)"
                            data-testid="note-edit"
                            (click)="openEdit(n)"
                          >
                            <cc-icon name="edit" />
                          </button>
                          <button
                            type="button"
                            class="cc-btn cc-btn--ghost cc-btn--icon cc-hit danger"
                            title="Anular"
                            [attr.aria-label]="'Anular nota del ' + dateTime(n.createdAt)"
                            data-testid="note-annul"
                            (click)="openAnnul(n)"
                          >
                            <cc-icon name="trash" />
                          </button>
                        }
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (notes.value().totalElements > notes.value().content.length) {
            <p class="cc-muted">Se muestran las primeras {{ notes.value().content.length }} de {{ notes.value().totalElements }} notas.</p>
          }
        }
      }
    </section>

    @if (formMode(); as mode) {
      <cc-care-modal [heading]="mode === 'edit' ? 'Corregir nota' : 'Agregar nota'" [wide]="true" testId="note-form-modal" (closed)="closeForm()">
        <form class="cc-stack" novalidate (submit)="onSubmit($event)" [attr.aria-label]="mode === 'edit' ? 'Corregir nota' : 'Agregar nota'">
          <cc-field label="Nota de evolución" inputId="note-content" [required]="true" [error]="contentError()">
            <textarea id="note-content" class="cc-input" rows="6" [formField]="f.content" [attr.aria-invalid]="!!contentError()"></textarea>
          </cc-field>
          @if (mode === 'edit') {
            <cc-field
              label="Motivo de la corrección"
              inputId="note-reason"
              [required]="true"
              [error]="reasonError()"
              hint="La versión anterior se conserva en el historial."
            >
              <textarea id="note-reason" class="cc-input" rows="2" [formField]="f.reason" [attr.aria-invalid]="!!reasonError()"></textarea>
            </cc-field>
          }
          @if (formError()) {
            <p class="cc-alert cc-alert--error" role="alert" data-testid="note-error">{{ formError() }}</p>
          }
          <div class="cc-actions">
            <button type="button" class="cc-btn cc-btn--ghost cc-hit" (click)="closeForm()">Cancelar</button>
            <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="saving()">
              {{ saving() ? 'Guardando…' : mode === 'edit' ? 'Guardar corrección' : 'Agregar' }}
            </button>
          </div>
        </form>
      </cc-care-modal>
    }

    @if (viewing(); as n) {
      <cc-care-modal heading="Nota de evolución" [wide]="true" testId="note-view-modal" (closed)="viewing.set(null)">
        @if (n.annulledAt) {
          <p class="cc-alert cc-alert--error" role="note">
            Anulada el {{ dateTime(n.annulledAt) }}. Motivo: {{ n.annulReason || 'Sin información disponible' }}
          </p>
        }
        <p class="note note-full" data-testid="note-view-content">{{ n.content }}</p>
        <dl class="summary">
          <div class="summary__item">
            <dt>Registrada</dt>
            <dd>{{ dateTime(n.createdAt) }}</dd>
          </div>
          <div class="summary__item">
            <dt>Profesional</dt>
            <dd>{{ n.professionalName || 'Profesional no disponible' }}</dd>
          </div>
          <div class="summary__item">
            <dt>Rol</dt>
            <dd>{{ role(n.professionalRoles) }}</dd>
          </div>
        </dl>
        @if (n.correctedAt) {
          <p class="cc-muted">Última corrección: {{ dateTime(n.correctedAt) }} · Motivo: {{ n.correctionReason || 'Sin información disponible' }}</p>
        }
        @if (canModify(n)) {
          <div class="cc-actions">
            <button type="button" class="cc-btn cc-btn--secondary cc-hit" (click)="openEdit(n)">
              <cc-icon name="edit" />
              Corregir
            </button>
            <button type="button" class="cc-btn cc-btn--danger cc-hit" (click)="openAnnul(n)">
              <cc-icon name="trash" />
              Anular
            </button>
          </div>
        }
      </cc-care-modal>
    }

    @if (annulling(); as n) {
      <cc-confirm-dialog
        heading="¿Anular esta nota?"
        message="La nota no se borra: queda marcada como anulada con tu motivo y deja de enviarse al resumen de IA."
        actionLabel="Anular"
        reasonLabel="Motivo de la anulación"
        testId="note-annul-confirm"
        [busy]="annulBusy()"
        [error]="annulError()"
        (confirmed)="annul(n, $event)"
        (cancelled)="annulling.set(null)"
      />
    }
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
  protected readonly role = roleLabel;
  protected readonly state = recordState;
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

  protected readonly viewing = signal<Nota | null>(null);
  protected readonly formMode = signal<'create' | 'edit' | null>(null);
  private readonly editing = signal<Nota | null>(null);

  protected readonly annulling = signal<Nota | null>(null);
  protected readonly annulBusy = signal(false);
  protected readonly annulError = signal('');

  protected readonly model = signal({ content: '', reason: '' });
  protected readonly f = form(this.model, (p) => {
    validate(p.content, ({ value }) => (value().trim() === '' ? { kind: 'blank', message: 'Escribe el contenido de la nota.' } : undefined));
    maxLength(p.content, NOTE_MAX_LENGTH, { message: `Máximo ${NOTE_MAX_LENGTH} caracteres.` });
    validate(p.reason, ({ value }) =>
      this.formMode() === 'edit' && value().trim() === '' ? { kind: 'required', message: 'Indica el motivo de la corrección.' } : undefined,
    );
    maxLength(p.reason, REASON_MAX, { message: `Máximo ${REASON_MAX} caracteres.` });
  });

  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  /** Solo quien escribió, con permiso, episodio activo y nota vigente (el backend lo vuelve a validar). */
  protected canModify(n: Nota): boolean {
    return this.canWrite() && !this.closed() && !n.annulledAt && n.professionalId === this.session.user()?.id;
  }

  protected contentError(): string | null {
    const state = this.f.content();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected reasonError(): string | null {
    const state = this.f.reason();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.formError.set('');
    this.f().reset({ content: '', reason: '' });
    this.formMode.set('create');
  }

  protected openEdit(n: Nota): void {
    this.viewing.set(null);
    this.editing.set(n);
    this.formError.set('');
    this.f().reset({ content: n.content, reason: '' });
    this.formMode.set('edit');
  }

  protected closeForm(): void {
    this.formMode.set(null);
    this.editing.set(null);
  }

  protected openAnnul(n: Nota): void {
    this.viewing.set(null);
    this.annulError.set('');
    this.annulling.set(n);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    const editing = this.editing();
    void submit(this.f, async () => {
      this.formError.set('');
      this.saving.set(true);
      const m = this.model();
      try {
        if (editing) {
          await new Promise<void>((resolve, reject) =>
            this.api.correctNote(editing.id, { content: m.content.trim(), reason: m.reason.trim() }).subscribe({ next: () => resolve(), error: reject }),
          );
          this.notice.show('Nota corregida. La versión anterior queda en el historial.', 'info');
        } else {
          await new Promise<void>((resolve, reject) =>
            this.api.createNote({ episodeId: this.episodeId(), content: m.content.trim() }).subscribe({ next: () => resolve(), error: reject }),
          );
          this.notice.show('Nota agregada.', 'info');
        }
        this.closeForm();
        this.notes.reload();
      } catch (error) {
        this.formError.set(saveErrorMessage(error, !!editing));
      } finally {
        this.saving.set(false);
      }
    });
  }

  protected async annul(n: Nota, reason: string): Promise<void> {
    this.annulError.set('');
    this.annulBusy.set(true);
    try {
      await new Promise<void>((resolve, reject) => this.api.annulNote(n.id, reason).subscribe({ next: () => resolve(), error: reject }));
      this.notice.show('Nota anulada.', 'info');
      this.annulling.set(null);
      this.notes.reload();
    } catch (error) {
      this.annulError.set(annulErrorMessage(error));
    } finally {
      this.annulBusy.set(false);
    }
  }
}
