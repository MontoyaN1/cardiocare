import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { form, FormField, submit, validate } from '@angular/forms/signals';
import { Field, formatDateTime, NoticeService, PaginaRegistrosVitales, RegistroVital, RegistroVitalNuevo, SessionStore, State } from '@cardiocare/shared';
import { CareApi, VITALS_URL } from '../data/care.api';
import { VITAL_FIELDS, VitalField, VitalKey, vitalError } from '../data/vital-ranges';
import { TrendChart, TrendPoint } from './trend-chart';

type VitalModel = Record<VitalKey, string>;

const EMPTY: VitalModel = {
  systolicPressure: '',
  diastolicPressure: '',
  heartRate: '',
  respiratoryRate: '',
  oxygenSaturation: '',
  temperature: '',
};

/** Mensajes fijos por estado HTTP: nunca se muestra el cuerpo del error del servidor. */
function saveErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo contactar el servidor.';
    if (error.status === 400) return 'El servidor rechazó alguna medida por estar fuera del rango aceptado.';
    if (error.status === 403) return 'No tienes permiso para registrar signos vitales.';
    if (error.status === 404) return 'El episodio ya no existe.';
  }
  return 'No se pudo registrar. Inténtalo de nuevo.';
}

const num = (v: number | null | undefined): string => (v === null || v === undefined ? '—' : String(v));

@Component({
  selector: 'cc-vitals-section',
  imports: [FormField, Field, State, TrendChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './section.css',
  template: `
    <section class="cc-stack" [attr.aria-labelledby]="showTitle() ? 'vitals-title' : null" [attr.aria-label]="showTitle() ? null : 'Signos vitales'">
      @if (showTitle()) {
        <h2 id="vitals-title" class="cc-title">Signos vitales</h2>
      }

      @if (canWrite() && !closed()) {
        <form
          class="register cc-stack"
          [class.cc-card]="showTitle()"
          novalidate
          (submit)="onSubmit($event)"
          aria-label="Registrar signos vitales"
        >
          @if (!showTitle()) {
            <p class="cc-muted">Complete las medidas y registre. La tendencia y el historial quedan abajo.</p>
          }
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
          @if (formError()) {
            <p class="cc-alert cc-alert--error" role="alert" data-testid="vitals-error">{{ formError() }}</p>
          }
          <div class="actions cc-cluster">
            <button class="cc-btn cc-btn--primary cc-hit" type="submit" [disabled]="saving()">
              {{ saving() ? 'Guardando…' : 'Registrar signos vitales' }}
            </button>
          </div>
        </form>
      } @else if (closed()) {
        <p class="cc-muted">El episodio está cerrado: no se registran nuevos signos vitales.</p>
      }

      @if (records.isLoading()) {
        <cc-state kind="loading" message="Cargando signos vitales…" />
      } @else if (records.error()) {
        <cc-state kind="error" message="No se pudieron cargar los signos vitales." (retry)="records.reload()" />
      } @else if (records.hasValue()) {
        @if (sorted().length === 0) {
          <cc-state kind="empty" message="Aún no hay signos vitales registrados." />
        } @else {
          <div class="cc-stack history">
            <h3 class="cc-title">Historial y tendencia</h3>
            <div class="metric cc-cluster">
              <label class="cc-label" for="vs-metric">Tendencia de</label>
              <select id="vs-metric" class="cc-input" (change)="metric.set(asKey($event))">
                @for (v of fields; track v.key) {
                  <option [value]="v.key" [selected]="v.key === metric()">{{ v.label }}</option>
                }
              </select>
            </div>
            <cc-trend-chart [points]="points()" [label]="current().label" [unit]="current().unit" />
            <div class="cc-table-wrap">
              <table class="cc-table">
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
                  </tr>
                </thead>
                <tbody>
                  @for (r of sorted(); track r.id) {
                    <tr>
                      <td data-label="Fecha">{{ dateTime(r.recordedAt) }}</td>
                      <td data-label="Presión">{{ pressure(r) }}</td>
                      <td data-label="FC">{{ n(r.heartRate) }}</td>
                      <td data-label="FR">{{ n(r.respiratoryRate) }}</td>
                      <td data-label="SatO₂">{{ n(r.oxygenSaturation) }}</td>
                      <td data-label="Temp.">{{ n(r.temperature) }}</td>
                      <td data-label="Profesional">#{{ r.professionalId }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            @if (records.value().totalElements > records.value().content.length) {
              <p class="cc-muted">Se muestran los primeros {{ records.value().content.length }} de {{ records.value().totalElements }} registros.</p>
            }
          </div>
        }
      }
    </section>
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
    return this.sorted().flatMap((r) => (typeof r[key] === 'number' ? [{ at: new Date(r.recordedAt).getTime(), value: r[key] as number }] : []));
  });

  protected readonly model = signal<VitalModel>({ ...EMPTY });
  protected readonly f = form(this.model, (p) => {
    for (const field of VITAL_FIELDS) {
      validate(p[field.key], ({ value }) => {
        const message = vitalError(field, value());
        return message ? { kind: 'range', message } : undefined;
      });
    }
  });

  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected error(field: VitalField): string | null {
    const state = this.f[field.key]();
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  protected asKey(event: Event): VitalKey {
    return (event.target as HTMLSelectElement).value as VitalKey;
  }

  protected pressure(r: RegistroVital): string {
    return r.systolicPressure == null && r.diastolicPressure == null ? '—' : `${num(r.systolicPressure)}/${num(r.diastolicPressure)}`;
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void submit(this.f, async () => {
      this.formError.set('');
      const body = this.toBody();
      if (Object.keys(body).length === 1) {
        this.formError.set('Ingresa al menos una medida.');
        return;
      }
      this.saving.set(true);
      try {
        await new Promise<void>((resolve, reject) => this.api.createVital(body).subscribe({ next: () => resolve(), error: reject }));
        this.notice.show('Signos vitales registrados.', 'info');
        this.f().reset({ ...EMPTY });
        this.records.reload();
      } catch (error) {
        this.formError.set(saveErrorMessage(error));
      } finally {
        this.saving.set(false);
      }
    });
  }

  private toBody(): RegistroVitalNuevo {
    const body: RegistroVitalNuevo = { episodeId: this.episodeId() };
    const m = this.model();
    for (const field of VITAL_FIELDS) {
      const text = m[field.key].trim().replace(',', '.');
      if (text !== '') body[field.key] = Number(text);
    }
    return body;
  }
}
