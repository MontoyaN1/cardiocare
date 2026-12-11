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

describe('VitalsSection', () => {
  it('pide los registros del episodio y los muestra del más reciente al más antiguo', async () => {
    const ctx = await setup();
    const req = await nextMatch(ctx.fixture, ctx.http, isGet(VITALS));
    expect(req.request.params.get('episodeId')).toBe('4');
    req.flush(page([fakeVital(1), fakeVital(3), fakeVital(2)]));
    await settle(ctx.fixture);
    const rows = Array.from(ctx.el.querySelectorAll('tbody tr'));
    expect(rows.length).toBe(3);
    expect(rows[0].querySelector('td[data-label="Fecha"]')?.textContent).toContain('3');
    expect(ctx.el.querySelector('cc-trend-chart svg')).not.toBeNull();
  });

  it('sin vitals:write no hay formulario', async () => {
    const { el } = await loaded(['vitals:read']);
    expect(el.querySelector('form')).toBeNull();
  });

  it('episodio cerrado: no hay formulario y se explica', async () => {
    const ctx = await setup(['vitals:read', 'vitals:write'], true);
    (await nextMatch(ctx.fixture, ctx.http, isGet(VITALS))).flush(page([]));
    await settle(ctx.fixture);
    expect(ctx.el.querySelector('form')).toBeNull();
    expect(ctx.el.textContent).toContain('episodio está cerrado');
  });

  it('un valor fuera de rango se bloquea en el cliente: muestra el rango y NO envía', async () => {
    const { fixture, el, http } = await loaded();
    typeInto(el, '#vs-heartRate', '999');
    submitForm(el);
    await until(fixture, () => el.textContent?.includes('entre 0 y 300') ?? false);
    http.expectNone(isMethod('POST', VITALS));
  });

  it('sin ninguna medida no envía y lo indica', async () => {
    const { fixture, el, http } = await loaded();
    submitForm(el);
    await until(fixture, () => el.querySelector('[data-testid="vitals-error"]') !== null);
    expect(el.querySelector('[data-testid="vitals-error"]')?.textContent).toContain('al menos una medida');
    http.expectNone(isMethod('POST', VITALS));
  });

  it('envía solo las medidas escritas como números (coma decimal admitida) y recarga', async () => {
    const { fixture, el, http } = await loaded();
    typeInto(el, '#vs-heartRate', '88');
    typeInto(el, '#vs-temperature', '37,2');
    submitForm(el);
    const post = await nextMatch(fixture, http, isMethod('POST', VITALS));
    expect(post.request.body).toEqual({ episodeId: 4, heartRate: 88, temperature: 37.2 });
    post.flush(fakeVital(9), { status: 201, statusText: 'Created' });
    const reload = await nextMatch(fixture, http, isGet(VITALS));
    reload.flush(page([fakeVital(9)]));
    await settle(fixture);
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
  });

  it('si el servidor responde 400 muestra un mensaje fijo, nunca su cuerpo', async () => {
    const { fixture, el, http } = await loaded();
    typeInto(el, '#vs-heartRate', '88');
    submitForm(el);
    (await nextMatch(fixture, http, isMethod('POST', VITALS))).flush({ detail: 'dato interno' }, { status: 400, statusText: 'Bad Request' });
    await until(fixture, () => el.querySelector('[data-testid="vitals-error"]') !== null);
    expect(el.querySelector('[data-testid="vitals-error"]')?.textContent).toContain('fuera del rango aceptado');
    expect(el.textContent).not.toContain('dato interno');
  });

  it('no ofrece editar ni borrar registros (trazabilidad)', async () => {
    const { el } = await loaded();
    const buttons = Array.from(el.querySelectorAll('button')).map((b) => b.textContent?.trim());
    expect(buttons).toEqual(['Registrar signos vitales']);
  });
});
