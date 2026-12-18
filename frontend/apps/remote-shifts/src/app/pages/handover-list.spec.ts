import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { fakeHandover, fakeTask, isGet, isMethod, loginWith, nextMatch, page, settle, until } from '../shifts.testing';
import { HandoverList } from './handover-list';

const HANDOVERS = '/api/shift-handovers';
const TASKS = '/api/tasks';

async function loaded(handovers = [fakeHandover(1)], permissions = ['handovers:read', 'handovers:receive', 'tasks:read'], userId = 7) {
  sessionStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  loginWith(permissions, userId);
  const fixture = TestBed.createComponent(HandoverList);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  (await nextMatch(fixture, http, isGet(HANDOVERS))).flush(page(handovers));
  await settle(fixture);
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

const confirmButton = (el: HTMLElement) =>
  Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.replace(/\s+/g, ' ').includes('Confirmar recepción')) as
    | HTMLButtonElement
    | undefined;

describe('HandoverList', () => {
  it('muestra las pendientes primero, con el conteo', async () => {
    const { el } = await loaded([
      fakeHandover(1, { receivedBy: 9, receivedAt: '2026-12-02T10:00:00Z' }),
      fakeHandover(2),
      fakeHandover(3),
    ]);
    const titles = Array.from(el.querySelectorAll('cc-handover-card article')).map((a) => a.getAttribute('data-pending'));
    expect(titles).toEqual(['true', 'true', null]);
    expect(el.querySelector('[data-testid="pending-count"]')?.textContent).toContain('2 pendientes');
  });

  it('muestra las 4 secciones SBAR al expandir el detalle', async () => {
    const { fixture, el } = await loaded([fakeHandover(1)]);
    expect(el.querySelector('dl.sbar')).toBeNull();
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Ver contenido SBAR')) as HTMLButtonElement).click();
    fixture.detectChanges();
    const dts = Array.from(el.querySelectorAll('dt')).map((d) => d.textContent?.replace(/\s+/g, ' ').trim());
    expect(dts).toEqual(['S Situación', 'B Antecedentes', 'A Evaluación', 'R Recomendación']);
    expect(el.textContent).toContain('Recomendación 1');
  });

  it('quien no tiene handovers:receive no ve el botón de confirmar recepción', async () => {
    const { el } = await loaded([fakeHandover(1)], ['handovers:read', 'handovers:write', 'tasks:read']);
    expect(confirmButton(el)).toBeUndefined();
  });

  it('"Agregar entrega" solo con handovers:write', async () => {
    const withWrite = await loaded([], ['handovers:read', 'handovers:write']);
    expect(withWrite.el.querySelector('[data-testid="handover-add"]')?.textContent).toMatch(/Agregar entrega/);
    TestBed.resetTestingModule();
    const without = await loaded([], ['handovers:read']);
    expect(without.el.querySelector('[data-testid="handover-add"]')).toBeNull();
  });

  it('confirmar envía la identidad de la sesión, recarga y muestra las pendientes transferidas', async () => {
    const { fixture, http, el } = await loaded([fakeHandover(1)]);
    confirmButton(el)!.click();
    const post = await nextMatch(fixture, http, isMethod('POST', `${HANDOVERS}/1/confirm`));
    expect(post.request.body).toEqual({ receivedBy: 7 });
    post.flush(fakeHandover(1, { receivedBy: 7, receivedAt: '2026-12-10T12:00:00Z' }));
    (await nextMatch(fixture, http, isGet(HANDOVERS))).flush(page([fakeHandover(1, { receivedBy: 7, receivedAt: '2026-12-10T12:00:00Z' })]));
    const tasks = await nextMatch(fixture, http, isGet(TASKS));
    expect(tasks.request.params.get('episodeId')).toBe('4');
    expect(tasks.request.params.get('status')).toBe('PENDING');
    tasks.flush(page([fakeTask(5, { assigneeId: 7, title: 'Control de dolor' })]));
    await settle(fixture);
    expect(el.querySelector('article')?.getAttribute('data-pending')).toBeNull();
    expect(confirmButton(el)).toBeUndefined();
    const pending = el.querySelector('[data-testid="pending-tasks"]')?.textContent ?? '';
    expect(pending).toContain('Control de dolor');
    expect(pending).toContain('Profesional #7');
  });

  it('una entrega ya recibida ofrece ver las pendientes del episodio bajo demanda', async () => {
    const { fixture, http, el } = await loaded([fakeHandover(1, { receivedBy: 9, receivedAt: '2026-12-02T10:00:00Z' })]);
    http.expectNone(isGet(TASKS));
    (Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.replace(/\s+/g, ' ').includes('Ver actividades pendientes'),
    ) as HTMLButtonElement).click();
    (await nextMatch(fixture, http, isGet(TASKS))).flush(page([]));
    await settle(fixture);
    expect(el.querySelector('[data-testid="pending-tasks"]')?.textContent).toContain('Sin actividades pendientes');
  });

  it('409 al confirmar: mensaje fijo, sin cuerpo del servidor, y se vuelve a leer el estado', async () => {
    const { fixture, http, el } = await loaded([fakeHandover(1)]);
    confirmButton(el)!.click();
    (await nextMatch(fixture, http, isMethod('POST', `${HANDOVERS}/1/confirm`))).flush({ detail: 'interno' }, { status: 409, statusText: 'Conflict' });
    (await nextMatch(fixture, http, isGet(HANDOVERS))).flush(page([fakeHandover(1, { receivedBy: 9, receivedAt: '2026-12-10T12:00:00Z' })]));
    await until(fixture, () => el.querySelector('[data-testid="confirm-error"]') !== null);
    expect(el.querySelector('[data-testid="confirm-error"]')?.textContent).toContain('ya fue confirmada');
    expect(el.textContent).not.toContain('interno');
  });

  it('403 al confirmar: mensaje de permiso', async () => {
    const { fixture, http, el } = await loaded([fakeHandover(1)]);
    confirmButton(el)!.click();
    (await nextMatch(fixture, http, isMethod('POST', `${HANDOVERS}/1/confirm`))).flush({}, { status: 403, statusText: 'Forbidden' });
    (await nextMatch(fixture, http, isGet(HANDOVERS))).flush(page([fakeHandover(1)]));
    await until(fixture, () => el.querySelector('[data-testid="confirm-error"]') !== null);
    expect(el.querySelector('[data-testid="confirm-error"]')?.textContent).toContain('No tienes permiso');
  });

  it('filtrar por episodio envía episodeId y reinicia la página', async () => {
    const { fixture, http, el } = await loaded([fakeHandover(1)]);
    (el.querySelector('[data-testid="handover-filter-toggle"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const input = el.querySelector('#handover-episode') as HTMLInputElement;
    input.value = '4';
    (el.querySelector('form[role="search"]') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    const req = await nextMatch(fixture, http, (r) => r.url === HANDOVERS && r.params.get('episodeId') === '4');
    expect(req.request.params.get('page')).toBe('0');
    req.flush(page([]));
    await settle(fixture);
    expect(el.textContent).toContain('No hay entregas para ese episodio');
  });
});
