import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { form, FormField, maxLength, submit, validate } from '@angular/forms/signals';
import {
  Badge,
  Field,
  formatDateTime,
  Icon,
  NoticeService,
  PaginaRegistrosVitales,
  RegistroVital,
  RegistroVitalCorreccion,
  RegistroVitalNuevo,
  roleLabel,
  SessionStore,
  State,
} from '@cardiocare/shared';
import { CareApi, VITALS_URL } from '../data/care.api';
import { VITAL_FIELDS, VitalField, VitalKey, vitalError } from '../data/vital-ranges';
import { CareModal } from './care-modal';
import { ConfirmDialog, REASON_MAX } from './confirm-dialog';
import { recordState } from './record-state';
import { TrendChart, TrendPoint } from './trend-chart';

type VitalModel = Record<VitalKey, string> & { reason: string };

const EMPTY: VitalModel = {
  systolicPressure: '',
  diastolicPressure: '',
  heartRate: '',
  respiratoryRate: '',
  oxygenSaturation: '',
  temperature: '',
  reason: '',
};

/** Mensajes fijos por estado HTTP: nunca se muestra el cuerpo del error del servidor. */
function saveErrorMessage(error: unknown, editing: boolean): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'El servidor rechazó alguna medida por estar fuera del rango aceptado.';
    if (error.status === 403) return editing ? 'Solo quien registró puede corregir este registro.' : 'No tienes permiso para registrar signos vitales.';
    if (error.status === 404) return editing ? 'El registro ya no existe.' : 'El episodio ya no existe.';
    if (error.status === 409) return 'El episodio está cerrado o el registro fue anulado.';
  }
  return 'No se pudo guardar. Inténtalo de nuevo.';
}

function annulErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 403) return 'Solo quien registró puede anular este registro.';
    if (error.status === 404) return 'El registro ya no existe.';
    if (error.status === 409) return 'El episodio está cerrado o el registro ya estaba anulado.';
  }
  return 'No se pudo anular. Inténtalo de nuevo.';
}

const num = (v: number | null | undefined): string => (v === null || v === undefined ? '—' : String(v));

@Component({
  selector: 'cc-vitals-section',
  imports: [FormField, Field, State, TrendChart, Icon, Badge, CareModal, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './section.css',
  template: `
    <section class="cc-stack" [attr.aria-labelledby]="showTitle() ? 'vitals-title' : null" [attr.aria-label]="showTitle() ? null : 'Signos vitales'">
      <div class="cc-toolbar">
        @if (showTitle()) {
          <h2 id="vitals-title" class="cc-title">Signos vitales</h2>
        } @else {
          <h3 class="cc-title">Registros de signos vitales</h3>
        }
        @if (canWrite() && !closed()) {
          <button type="button" class="cc-btn cc-btn--primary cc-hit" data-testid="vitals-add" (click)="openCreate()">
            <cc-icon name="plus" />
            Registrar signos vitales
          </button>
        }
      </div>
      @if (closed()) {
        <p class="cc-muted">El episodio está cerrado: no se registran ni modifican signos vitales.</p>
      }

      @if (records.isLoading() && !records.hasValue()) {
        <cc-state kind="loading" message="Cargando signos vitales…" />
      } @else if (records.error()) {
        <cc-state kind="error" message="No se pudieron cargar los signos vitales." (retry)="records.reload()" />
      } @else if (records.hasValue()) {
        @if (sorted().length === 0) {
          <cc-state kind="empty" message="Aún no hay signos vitales registrados." />
        } @else {
          <div class="cc-table-wrap">
            <table class="cc-table" data-testid="vitals-table">
              <caption class="cc-visually-hidden">
                Registros de signos vitales, del más reciente al más antiguo
              </caption>
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Presión (mmHg)</th>
                  <th scope="col">FC (lpm)</th>
                  <th scope="col">FR (rpm)</th>
                  <th scope="col">SatO₂ (%)</th>
                  <th scope="col">Temp. (°C)</th>
                  <th scope="col">Profesional</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (r of sorted(); track r.id) {
                  <tr [attr.data-annulled]="r.annulledAt ? 'true' : null">
                    <td data-label="Fecha">{{ dateTime(r.recordedAt) }}</td>
                    <td data-label="Presión">{{ pressure(r) }}</td>
                    <td data-label="FC">{{ n(r.heartRate) }}</td>
                    <td data-label="FR">{{ n(r.respiratoryRate) }}</td>
                    <td data-label="SatO₂">{{ n(r.oxygenSaturation) }}</td>
                    <td data-label="Temp.">{{ n(r.temperature) }}</td>
                    <td data-label="Profesional">{{ r.professionalName || 'Profesional no disponible' }}</td>
                    <td data-label="Estado">
                      @let st = state(r);
                      <cc-badge [tone]="st.tone">{{ st.label }}</cc-badge>
                    </td>
                    <td data-label="Acciones">
                      <span class="row-actions">
                        <button
                          type="button"
                          class="cc-btn cc-btn--ghost cc-btn--icon cc-hit"
                          title="Ver"
                          [attr.aria-label]="'Ver registro del ' + dateTime(r.recordedAt)"
                          data-testid="vital-view"
                          (click)="viewing.set(r)"
                        >
                          <cc-icon name="eye" />
                        </button>
                        @if (canModify(r)) {
                          <button
                            type="button"
                            class="cc-btn cc-btn--ghost cc-btn--icon cc-hit"
                            title="Corregir"
                            [attr.aria-label]="'Corregir registro del ' + dateTime(r.recordedAt)"
                            data-testid="vital-edit"
                            (click)="openEdit(r)"
                          >
                            <cc-icon name="edit" />
                          </button>
                          <button
                            type="button"
                            class="cc-btn cc-btn--ghost cc-btn--icon cc-hit danger"
                            title="Anular"
                            [attr.aria-label]="'Anular registro del ' + dateTime(r.recordedAt)"
                            data-testid="vital-annul"
                            (click)="openAnnul(r)"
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
          @if (records.value().totalElements > records.value().content.length) {
            <p class="cc-muted">Se muestran los primeros {{ records.value().content.length }} de {{ records.value().totalElements }} registros.</p>
          }

          <div class="cc-stack history">
            <div class="metric cc-cluster">
              <h3 class="cc-title">Tendencia</h3>
              <label class="cc-label" for="vs-metric">de</label>
              <select id="vs-metric" class="cc-input" (change)="metric.set(asKey($event))">
                @for (v of fields; track v.key) {
                  <option [value]="v.key" [selected]="v.key === metric()">{{ v.label }}</option>
                }
              </select>
            </div>
            <cc-trend-chart [points]="points()" [label]="current().label" [unit]="current().unit" />
            <p class="cc-muted meta">Los registros anulados no se incluyen en la tendencia.</p>
          </div>
        }
      }
    </section>

    @if (formMode(); as mode) {
      <cc-care-modal
        [heading]="mode === 'edit' ? 'Corregir signos vitales' : 'Registrar signos vitales'"
        [wide]="true"
        testId="vitals-form-modal"
        (closed)="closeForm()"
      >
        <form class="cc-stack" novalidate (submit)="onSubmit($event)" [attr.aria-label]="mode === 'edit' ? 'Corregir signos vitales' : 'Registrar signos vitales'">
          <p class="cc-muted">
            {{ mode === 'edit' ? 'La versión anterior se conserva en el historial del registro.' : 'Completa al menos una medida.' }}
          </p>
          <div class="fields">
            @for (v of fields; track v.key) {
              <cc-field [label]="v.label + ' (' + v.unit + ')'" [inputId]="'vs-' + v.key" [hint]="v.min + '–' + v.max" [error]="error(v)">
                <input
                  class="cc-input"
                  [id]="'vs-' + v.key"
                  inputmode="decimal"
                  autocomplete="off"
                  [formField]="f[v.key]"
                  [attr.aria-invalid]="!!error(v)"
                />
              </cc-field>
            }
          </div>
          @if (mode === 'edit') {
            <cc-field label="Motivo de la corrección" inputId="vs-reason" [required]="true" [error]="reasonError()">
              <textarea id="vs-reason" class="cc-input" rows="2" [formField]="f.reason" [attr.aria-invalid]="!!reasonError()"></textarea>
            </cc-field>
          }
          @if (formError()) {
            <p class="cc-alert cc-alert--error" role="alert" data-testid="vitals-error">{{ formError() }}</p>
          }
          <div class="cc-actions">
            <button type="button" class="cc-btn cc-btn--ghost cc-hit" (click)="closeForm()">Cancelar</button>
            <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="saving()">
              {{ saving() ? 'Guardando…' : mode === 'edit' ? 'Guardar corrección' : 'Registrar' }}
            </button>
          </div>
        </form>
      </cc-care-modal>
    }

    @if (viewing(); as r) {
      <cc-care-modal heading="Registro de signos vitales" [wide]="true" testId="vital-view-modal" (closed)="viewing.set(null)">
        @if (r.annulledAt) {
          <p class="cc-alert cc-alert--error" role="note">
            Anulado el {{ dateTime(r.annulledAt) }}. Motivo: {{ r.annulReason || 'Sin información disponible' }}
          </p>
        }
        <dl class="summary">
          @for (v of fields; track v.key) {
            <div class="summary__item">
              <dt>{{ v.label }}</dt>
              <dd>{{ r[v.key] ?? '—' }} {{ r[v.key] != null ? v.unit : '' }}</dd>
            </div>
          }
          <div class="summary__item">
            <dt>Registrado</dt>
            <dd>{{ dateTime(r.recordedAt) }}</dd>
          </div>
          <div class="summary__item">
            <dt>Profesional</dt>
            <dd>{{ r.professionalName || 'Profesional no disponible' }}</dd>
          </div>
          <div class="summary__item">
            <dt>Rol</dt>
            <dd>{{ role(r.professionalRoles) }}</dd>
          </div>
        </dl>
        @if (r.correctedAt) {
          <p class="cc-muted">Última corrección: {{ dateTime(r.correctedAt) }} · Motivo: {{ r.correctionReason || 'Sin información disponible' }}</p>
        }
        @if (canModify(r)) {
          <div class="cc-actions">
            <button type="button" class="cc-btn cc-btn--secondary cc-hit" (click)="openEdit(r)">
              <cc-icon name="edit" />
              Corregir
            </button>
            <button type="button" class="cc-btn cc-btn--danger cc-hit" (click)="openAnnul(r)">
              <cc-icon name="trash" />
              Anular
            </button>
          </div>
        }
      </cc-care-modal>
    }

    @if (annulling(); as r) {
      <cc-confirm-dialog
        heading="¿Anular este registro?"
        message="El registro no se borra: queda marcado como anulado con tu motivo y deja de contar en la tendencia."
        actionLabel="Anular"
        reasonLabel="Motivo de la anulación"
        testId="vital-annul-confirm"
        [busy]="annulBusy()"
        [error]="annulError()"
        (confirmed)="annul(r, $event)"
        (cancelled)="annulling.set(null)"
      />
    }
  `,
})
export class VitalsSection {
  private readonly api = inject(CareApi);
  private readonly notice = inject(NoticeService);
  private readonly session = inject(SessionStore);

  readonly episodeId = input.required<number>();
  readonly closed = input(false);
  readonly showTitle = input(true);

  protected readonly fields = VITAL_FIELDS;
  protected readonly dateTime = formatDateTime;
  protected readonly n = num;
  protected readonly role = roleLabel;
  protected readonly state = recordState;
  protected readonly canWrite = computed(() => this.session.can({ permissions: ['vitals:write'] }));

  protected readonly records = httpResource<PaginaRegistrosVitales>(() => ({
    url: VITALS_URL,
    params: { episodeId: this.episodeId(), size: 50 },
  }));

  protected readonly sorted = computed<RegistroVital[]>(() =>
    [...(this.records.hasValue() ? this.records.value().content : [])].sort(
      (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
    ),
  );

  protected readonly metric = signal<VitalKey>('heartRate');
  protected readonly current = computed(() => VITAL_FIELDS.find((v) => v.key === this.metric()) ?? VITAL_FIELDS[0]);
  protected readonly points = computed<TrendPoint[]>(() => {
    const key = this.metric();
    return this.sorted()
      .filter((r) => !r.annulledAt)
      .flatMap((r) => (typeof r[key] === 'number' ? [{ at: new Date(r.recordedAt).getTime(), value: r[key] as number }] : []));
  });

  protected readonly viewing = signal<RegistroVital | null>(null);
  protected readonly formMode = signal<'create' | 'edit' | null>(null);
  private readonly editing = signal<RegistroVital | null>(null);

  protected readonly annulling = signal<RegistroVital | null>(null);
  protected readonly annulBusy = signal(false);
  protected readonly annulError = signal('');

  protected readonly model = signal<VitalModel>({ ...EMPTY });
  protected readonly f = form(this.model, (p) => {
    for (const field of VITAL_FIELDS) {
      validate(p[field.key], ({ value }) => {
        const message = vitalError(field, value());
        return message ? { kind: 'range', message } : undefined;
      });
    }
    validate(p.reason, ({ value }) =>
      this.formMode() === 'edit' && value().trim() === '' ? { kind: 'required', message: 'Indica el motivo de la corrección.' } : undefined,
    );
    maxLength(p.reason, REASON_MAX, { message: `Máximo ${REASON_MAX} caracteres.` });
  });

  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  /** Solo quien registró, con permiso, episodio activo y registro vigente (el backend lo vuelve a validar). */
  protected canModify(r: RegistroVital): boolean {
    return this.canWrite() && !this.closed() && !r.annulledAt && r.professionalId === this.session.user()?.id;
  }

  protected error(field: VitalField): string | null {
    const state = this.f[field.key]();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected reasonError(): string | null {
    const state = this.f.reason();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected asKey(event: Event): VitalKey {
    return (event.target as HTMLSelectElement).value as VitalKey;
  }

  protected pressure(r: RegistroVital): string {
    return r.systolicPressure == null && r.diastolicPressure == null ? '—' : `${num(r.systolicPressure)}/${num(r.diastolicPressure)}`;
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.formError.set('');
    this.f().reset({ ...EMPTY });
    this.formMode.set('create');
  }

  protected openEdit(r: RegistroVital): void {
    this.viewing.set(null);
    this.editing.set(r);
    this.formError.set('');
    const values = { ...EMPTY };
    for (const field of VITAL_FIELDS) values[field.key] = r[field.key] == null ? '' : String(r[field.key]);
    this.f().reset(values);
    this.formMode.set('edit');
  }

  protected closeForm(): void {
    this.formMode.set(null);
    this.editing.set(null);
  }

  protected openAnnul(r: RegistroVital): void {
    this.viewing.set(null);
    this.annulError.set('');
    this.annulling.set(r);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    const editing = this.editing();
    void submit(this.f, async () => {
      this.formError.set('');
      const measures = this.measures();
      if (Object.keys(measures).length === 0) {
        this.formError.set('Ingresa al menos una medida.');
        return;
      }
      this.saving.set(true);
      try {
        if (editing) {
          const body: RegistroVitalCorreccion = { ...measures, reason: this.model().reason.trim() };
          await new Promise<void>((resolve, reject) => this.api.correctVital(editing.id, body).subscribe({ next: () => resolve(), error: reject }));
          this.notice.show('Registro corregido. La versión anterior queda en el historial.', 'info');
        } else {
          const body: RegistroVitalNuevo = { episodeId: this.episodeId(), ...measures };
          await new Promise<void>((resolve, reject) => this.api.createVital(body).subscribe({ next: () => resolve(), error: reject }));
          this.notice.show('Signos vitales registrados.', 'info');
        }
        this.closeForm();
        this.records.reload();
      } catch (error) {
        this.formError.set(saveErrorMessage(error, !!editing));
      } finally {
        this.saving.set(false);
      }
    });
  }

  protected async annul(r: RegistroVital, reason: string): Promise<void> {
    this.annulError.set('');
    this.annulBusy.set(true);
    try {
      await new Promise<void>((resolve, reject) => this.api.annulVital(r.id, reason).subscribe({ next: () => resolve(), error: reject }));
      this.notice.show('Registro anulado.', 'info');
      this.annulling.set(null);
      this.records.reload();
    } catch (error) {
      this.annulError.set(annulErrorMessage(error));
    } finally {
      this.annulBusy.set(false);
    }
  }

  private measures(): Partial<Record<VitalKey, number>> {
    const body: Partial<Record<VitalKey, number>> = {};
    const m = this.model();
    for (const field of VITAL_FIELDS) {
      const text = m[field.key].trim().replace(',', '.');
      if (text !== '') body[field.key] = Number(text);
    }
    return body;
  }
}
