import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { fakeVital, isGet, isMethod, loginWith, nextMatch, page, settle, submitForm, typeInto, until } from '../care.testing';
import { vitalError, VITAL_FIELDS } from '../data/vital-ranges';
import { TrendChart } from './trend-chart';
import { VitalsSection } from './vitals-section';

const VITALS = '/api/vital-sign-records';

async function setup(permissions = ['vitals:read', 'vitals:write'], closed = false) {
  sessionStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  loginWith(permissions);
  const fixture = TestBed.createComponent(VitalsSection);
  fixture.componentRef.setInput('episodeId', 4);
  fixture.componentRef.setInput('closed', closed);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, http, el };
}

async function loaded(permissions?: string[], records = [fakeVital(1), fakeVital(3, { heartRate: 95 }), fakeVital(2, { heartRate: 70 })]) {
  const ctx = await setup(permissions);
  (await nextMatch(ctx.fixture, ctx.http, isGet(VITALS))).flush(page(records));
  await settle(ctx.fixture);
  return ctx;
}

describe('vitalError (rangos del contrato)', () => {
  const hr = VITAL_FIELDS.find((f) => f.key === 'heartRate')!;
  it('vacío es válido (campo opcional)', () => expect(vitalError(hr, '  ')).toBeNull());
  it('acepta los límites y valores intermedios', () => {
    expect(vitalError(hr, '0')).toBeNull();
    expect(vitalError(hr, '300')).toBeNull();
    expect(vitalError(hr, '72,5')).toBeNull();
  });
  it('rechaza fuera de rango y no numéricos', () => {
    expect(vitalError(hr, '301')).toContain('entre 0 y 300');
    expect(vitalError(hr, '-1')).toContain('entre 0 y 300');
    expect(vitalError(hr, 'abc')).toContain('número');
  });
});

describe('TrendChart', () => {
  function chart(points: { at: number; value: number }[]) {
    TestBed.configureTestingModule({});
    const fixture = TestBed.createComponent(TrendChart);
    fixture.componentRef.setInput('points', points);
    fixture.componentRef.setInput('label', 'Frecuencia cardíaca');
    fixture.componentRef.setInput('unit', 'lpm');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('con menos de 2 puntos muestra un mensaje en vez de un gráfico', () => {
    const el = chart([{ at: 1, value: 80 }]);
    expect(el.querySelector('svg')).toBeNull();
    expect(el.querySelector('[data-testid="chart-empty"]')).not.toBeNull();
  });

  it('dibuja una línea con un punto por registro y descripción accesible', () => {
    const el = chart([
      { at: 3, value: 95 },
      { at: 1, value: 80 },
      { at: 2, value: 70 },
    ]);
    expect(el.querySelectorAll('circle').length).toBe(3);
    expect(el.querySelector('polyline')?.getAttribute('points')).not.toContain('NaN');
    const label = el.querySelector('svg')?.getAttribute('aria-label') ?? '';
    expect(label).toContain('Frecuencia cardíaca');
    expect(label).toContain('3 registros');
    expect(label).toContain('95');
    expect(el.textContent).toContain('Mín 70');
    expect(el.textContent).toContain('Máx 95');
  });

  it('valores iguales no producen coordenadas inválidas', () => {
    const el = chart([
      { at: 1, value: 60 },
      { at: 2, value: 60 },
    ]);
    expect(el.querySelector('polyline')?.getAttribute('points')).not.toContain('NaN');
  });
});

const click = (el: HTMLElement, selector: string) => (el.querySelector(selector) as HTMLButtonElement).click();

async function openCreate(fixture: { detectChanges(): void }, el: HTMLElement) {
  click(el, '[data-testid="vitals-add"]');
  await until(fixture, () => el.querySelector('[data-testid="vitals-form-modal"] form') !== null);
}

describe('VitalsSection', () => {
  it('pide los registros del episodio y los muestra en tabla del más reciente al más antiguo', async () => {
    const ctx = await setup();
    const req = await nextMatch(ctx.fixture, ctx.http, isGet(VITALS));
    expect(req.request.params.get('episodeId')).toBe('4');
    req.flush(page([fakeVital(1), fakeVital(3), fakeVital(2)]));
    await settle(ctx.fixture);
    const rows = Array.from(ctx.el.querySelectorAll('[data-testid="vitals-table"] tbody tr'));
    expect(rows.length).toBe(3);
    expect(rows[0].querySelector('td[data-label="Fecha"]')?.textContent).toContain('3');
    expect(ctx.el.querySelector('cc-trend-chart svg')).not.toBeNull();
  });

  it('el formulario vive en un modal que se abre con el botón de la cabecera', async () => {
    const { fixture, el } = await loaded();
    expect(el.querySelector('form')).toBeNull();
    await openCreate(fixture, el);
    expect(el.querySelector('#vs-heartRate')).not.toBeNull();
    expect(el.querySelector('#vs-reason')).toBeNull();
  });

  it('sin vitals:write no hay botón de registrar ni acciones de corrección', async () => {
    const { el } = await loaded(['vitals:read']);
    expect(el.querySelector('[data-testid="vitals-add"]')).toBeNull();
    expect(el.querySelector('[data-testid="vital-edit"]')).toBeNull();
    expect(el.querySelectorAll('[data-testid="vital-view"]').length).toBe(3);
  });

  it('episodio cerrado: sin botón de registrar y se explica', async () => {
    const ctx = await setup(['vitals:read', 'vitals:write'], true);
    (await nextMatch(ctx.fixture, ctx.http, isGet(VITALS))).flush(page([]));
    await settle(ctx.fixture);
    expect(ctx.el.querySelector('[data-testid="vitals-add"]')).toBeNull();
    expect(ctx.el.textContent).toContain('episodio está cerrado');
  });

  it('un valor fuera de rango se bloquea en el cliente: muestra el rango y NO envía', async () => {
    const { fixture, el, http } = await loaded();
    await openCreate(fixture, el);
    typeInto(el, '#vs-heartRate', '999');
    submitForm(el);
    await until(fixture, () => el.textContent?.includes('entre 0 y 300') ?? false);
    http.expectNone(isMethod('POST', VITALS));
  });

  it('sin ninguna medida no envía y lo indica', async () => {
    const { fixture, el, http } = await loaded();
    await openCreate(fixture, el);
    submitForm(el);
    await until(fixture, () => el.querySelector('[data-testid="vitals-error"]') !== null);
    expect(el.querySelector('[data-testid="vitals-error"]')?.textContent).toContain('al menos una medida');
    http.expectNone(isMethod('POST', VITALS));
  });

  it('envía solo las medidas escritas como números (coma decimal admitida), cierra el modal y recarga', async () => {
    const { fixture, el, http } = await loaded();
    await openCreate(fixture, el);
    typeInto(el, '#vs-heartRate', '88');
    typeInto(el, '#vs-temperature', '37,2');
    submitForm(el);
    const post = await nextMatch(fixture, http, isMethod('POST', VITALS));
    expect(post.request.body).toEqual({ episodeId: 4, heartRate: 88, temperature: 37.2 });
    post.flush(fakeVital(9), { status: 201, statusText: 'Created' });
    const reload = await nextMatch(fixture, http, isGet(VITALS));
    reload.flush(page([fakeVital(9)]));
    await settle(fixture);
    expect(el.querySelector('[data-testid="vitals-form-modal"]')).toBeNull();
    expect(el.querySelectorAll('[data-testid="vitals-table"] tbody tr').length).toBe(1);
  });

  it('si el servidor responde 400 muestra un mensaje fijo, nunca su cuerpo', async () => {
    const { fixture, el, http } = await loaded();
    await openCreate(fixture, el);
    typeInto(el, '#vs-heartRate', '88');
    submitForm(el);
    (await nextMatch(fixture, http, isMethod('POST', VITALS))).flush({ detail: 'dato interno' }, { status: 400, statusText: 'Bad Request' });
    await until(fixture, () => el.querySelector('[data-testid="vitals-error"]') !== null);
    expect(el.querySelector('[data-testid="vitals-error"]')?.textContent).toContain('fuera del rango aceptado');
    expect(el.textContent).not.toContain('dato interno');
  });

  it('solo quien registró ve Corregir y Anular; los demás solo Ver', async () => {
    const { el } = await loaded(undefined, [fakeVital(1, { professionalId: 1 }), fakeVital(2, { professionalId: 2 })]);
    expect(el.querySelectorAll('[data-testid="vital-view"]').length).toBe(2);
    expect(el.querySelectorAll('[data-testid="vital-edit"]').length).toBe(1);
    expect(el.querySelectorAll('[data-testid="vital-annul"]').length).toBe(1);
  });

  it('Ver abre un modal con el detalle y el profesional', async () => {
    const { fixture, el } = await loaded(undefined, [fakeVital(1, { professionalName: 'Enfermera Demo Uno', professionalRoles: ['ENFERMERO'] })]);
    click(el, '[data-testid="vital-view"]');
    await until(fixture, () => el.querySelector('[data-testid="vital-view-modal"]') !== null);
    const modal = el.querySelector('[data-testid="vital-view-modal"]')?.textContent ?? '';
    expect(modal).toContain('Enfermera Demo Uno');
    expect(modal).toContain('Enfermería');
    expect(modal).toContain('80');
  });

  it('Corregir exige motivo y envía PUT con las medidas y el motivo', async () => {
    const { fixture, el, http } = await loaded(undefined, [fakeVital(1, { professionalId: 1, heartRate: 80 })]);
    click(el, '[data-testid="vital-edit"]');
    await until(fixture, () => el.querySelector('#vs-reason') !== null);
    expect((el.querySelector('#vs-heartRate') as HTMLInputElement).value).toBe('80');
    typeInto(el, '#vs-heartRate', '84');
    submitForm(el);
    await until(fixture, () => el.textContent?.includes('motivo de la corrección') ?? false);
    http.expectNone(isMethod('PUT', `${VITALS}/1`));

    typeInto(el, '#vs-reason', 'Error de digitación');
    submitForm(el);
    const put = await nextMatch(fixture, http, isMethod('PUT', `${VITALS}/1`));
    expect(put.request.body).toEqual({ heartRate: 84, reason: 'Error de digitación' });
    put.flush(fakeVital(1, { heartRate: 84, correctedAt: '2026-12-02T10:00:00Z' }));
    (await nextMatch(fixture, http, isGet(VITALS))).flush(page([fakeVital(1, { professionalId: 1, heartRate: 84, correctedAt: '2026-12-02T10:00:00Z' })]));
    await settle(fixture);
    expect(el.querySelector('[data-testid="vitals-table"] tbody tr')?.textContent).toContain('Corregido');
  });

  it('Anular pide motivo, envía POST /annul y el registro queda marcado (no se borra)', async () => {
    const { fixture, el, http } = await loaded(undefined, [fakeVital(1, { professionalId: 1 })]);
    click(el, '[data-testid="vital-annul"]');
    await until(fixture, () => el.querySelector('[data-testid="vital-annul-confirm"]') !== null);
    typeInto(el, '#confirm-reason', 'Registrado en el paciente equivocado');
    submitForm(el, '[data-testid="vital-annul-confirm"] form');
    const post = await nextMatch(fixture, http, isMethod('POST', `${VITALS}/1/annul`));
    expect(post.request.body).toEqual({ reason: 'Registrado en el paciente equivocado' });
    post.flush(fakeVital(1, { annulledAt: '2026-12-02T10:00:00Z' }));
    (await nextMatch(fixture, http, isGet(VITALS))).flush(page([fakeVital(1, { professionalId: 1, annulledAt: '2026-12-02T10:00:00Z' })]));
    await settle(fixture);
    const row = el.querySelector('[data-testid="vitals-table"] tbody tr');
    expect(row?.getAttribute('data-annulled')).toBe('true');
    expect(row?.textContent).toContain('Anulado');
    expect(el.querySelector('[data-testid="vital-edit"]')).toBeNull();
  });
});

