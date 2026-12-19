import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { isOverdue, NEXT_STATUS } from '../data/care.api';
import { fakeTask, isGet, isMethod, loginWith, nextMatch, page, settle, submitForm, typeInto, until } from '../care.testing';
import { TasksPage } from '../pages/tasks-page';
import { TaskPanel } from './task-panel';

const TASKS = '/api/tasks';
const PAST = '2020-01-01T00:00:00Z';
const FUTURE = '2999-01-01T00:00:00Z';

async function loaded(tasks = [fakeTask(1)], permissions = ['tasks:read', 'tasks:write'], episodeId: number | null = 4) {
  sessionStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  loginWith(permissions);
  const fixture = TestBed.createComponent(TaskPanel);
  fixture.componentRef.setInput('episodeId', episodeId);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const first = await nextMatch(fixture, http, isGet(TASKS));
  first.flush(page(tasks, 10));
  await settle(fixture);
  return { fixture, http, el: fixture.nativeElement as HTMLElement, first };
}

describe('reglas de actividades', () => {
  it('solo avanza PENDING → IN_PROGRESS → COMPLETED', () => {
    expect(NEXT_STATUS.PENDING?.next).toBe('IN_PROGRESS');
    expect(NEXT_STATUS.IN_PROGRESS?.next).toBe('COMPLETED');
    expect(NEXT_STATUS.COMPLETED).toBeNull();
  });

  it('vencida = fecha pasada y no completada', () => {
    expect(isOverdue({ status: 'PENDING', dueDate: PAST })).toBe(true);
    expect(isOverdue({ status: 'IN_PROGRESS', dueDate: PAST })).toBe(true);
    expect(isOverdue({ status: 'COMPLETED', dueDate: PAST })).toBe(false);
    expect(isOverdue({ status: 'PENDING', dueDate: FUTURE })).toBe(false);
    expect(isOverdue({ status: 'PENDING' })).toBe(false);
  });
});

describe('TaskPanel', () => {
  it('pide las actividades del episodio y marca como "Vencida" solo las que corresponden', async () => {
    const { el, first } = await loaded([
      fakeTask(1, { dueDate: PAST }),
      fakeTask(2, { dueDate: FUTURE }),
      fakeTask(3, { dueDate: PAST, status: 'COMPLETED' }),
    ]);
    expect(first.request.params.get('episodeId')).toBe('4');
    const rows = Array.from(el.querySelectorAll('tbody tr'));
    expect(rows.map((r) => r.textContent?.includes('Vencida'))).toEqual([true, false, false]);
    expect(rows[0].getAttribute('data-overdue')).toBe('true');
  });

  it('cada fila ofrece solo la siguiente transición válida', async () => {
    const { el } = await loaded([fakeTask(1), fakeTask(2, { status: 'IN_PROGRESS' }), fakeTask(3, { status: 'COMPLETED' })]);
    const actions = Array.from(el.querySelectorAll('tbody tr')).map((r) => r.querySelector('td[data-label="Avance"] button')?.textContent?.trim() ?? null);
    expect(actions).toEqual(['Iniciar', 'Completar', null]);
  });

  it('sin tasks:write no hay acciones ni formulario de creación', async () => {
    const { el } = await loaded([fakeTask(1)], ['tasks:read']);
    expect(el.querySelector('td[data-label="Avance"] button')).toBeNull();
    expect(el.querySelector('[data-testid="task-add"]')).toBeNull();
    expect(el.querySelector('[data-testid="task-edit"]')).toBeNull();
    expect(el.querySelector('[data-testid="task-view"]')).not.toBeNull();
  });

  it('muestra el responsable con su rol y Ver abre la guía en un modal', async () => {
    const { fixture, el } = await loaded([
      fakeTask(1, {
        assigneeId: 3,
        assigneeName: 'Enfermera Demo Uno',
        assigneeRoles: ['ENFERMERO'],
        instructions: '1. Paso uno',
        precautions: '- No hacer esto',
      }),
    ]);
    const assignee = el.querySelector('[data-testid="task-assignee"]')?.textContent ?? '';
    expect(assignee).toContain('Enfermera Demo Uno');
    expect(assignee).toContain('Enfermería');
    expect(el.querySelector('[data-testid="task-guidance"]')).toBeNull();

    (el.querySelector('[data-testid="task-view"]') as HTMLButtonElement).click();
    await until(fixture, () => el.querySelector('[data-testid="task-view-modal"]') !== null);
    const guide = el.querySelector('[data-testid="task-guidance"]')?.textContent ?? '';
    expect(guide).toContain('Qué hacer y cómo');
    expect(guide).toContain('1. Paso uno');
    expect(guide).toContain('- No hacer esto');
    expect(guide).toContain('Sin información disponible');
  });

  it('"Solo vencidas" y el estado se envían como filtros y reinician la página', async () => {
    const { fixture, http, el } = await loaded();
    const check = el.querySelector('input[type="checkbox"]') as HTMLInputElement;
    check.checked = true;
    check.dispatchEvent(new Event('change'));
    const byOverdue = await nextMatch(fixture, http, (r) => r.url === TASKS && r.params.get('overdue') === 'true');
    expect(byOverdue.request.params.get('page')).toBe('0');
    byOverdue.flush(page([], 10));
    await settle(fixture);
    expect(el.textContent).toContain('Ninguna actividad coincide con los filtros');

    typeInto(el, '#task-status', 'IN_PROGRESS');
    const byStatus = await nextMatch(fixture, http, (r) => r.url === TASKS && r.params.get('status') === 'IN_PROGRESS');
    expect(byStatus.request.params.get('overdue')).toBe('true');
    byStatus.flush(page([], 10));
  });

  it('"Iniciar" envía PATCH con el estado siguiente y recarga la lista', async () => {
    const { fixture, http, el } = await loaded([fakeTask(7)]);
    (el.querySelector('td[data-label="Avance"] button') as HTMLButtonElement).click();
    const patch = await nextMatch(fixture, http, isMethod('PATCH', `${TASKS}/7/status`));
    expect(patch.request.body).toEqual({ status: 'IN_PROGRESS' });
    patch.flush(fakeTask(7, { status: 'IN_PROGRESS' }));
    (await nextMatch(fixture, http, isGet(TASKS))).flush(page([fakeTask(7, { status: 'IN_PROGRESS' })], 10));
    await settle(fixture);
    expect(el.querySelector('td[data-label="Avance"] button')?.textContent).toContain('Completar');
  });

  it('una transición inválida (400) muestra un mensaje fijo, no el cuerpo, y vuelve a leer el estado real', async () => {
    const { fixture, http, el } = await loaded([fakeTask(7)]);
    (el.querySelector('td[data-label="Avance"] button') as HTMLButtonElement).click();
    (await nextMatch(fixture, http, isMethod('PATCH', `${TASKS}/7/status`))).flush(
      { detail: 'detalle interno' },
      { status: 400, statusText: 'Bad Request' },
    );
    const reload = await nextMatch(fixture, http, isGet(TASKS));
    reload.flush(page([fakeTask(7, { status: 'COMPLETED' })], 10));
    await settle(fixture);
    const alert = el.querySelector('[data-testid="task-row-error"]');
    expect(alert?.textContent).toContain('transición de estado no está permitida');
    expect(el.textContent).not.toContain('detalle interno');
    expect(el.querySelector('td[data-label="Avance"] button')).toBeNull();
  });

  it('Editar abre el modal con los datos y envía PUT', async () => {
    const { fixture, http, el } = await loaded([fakeTask(7, { instructions: 'Paso previo' })]);
    (el.querySelector('[data-testid="task-edit"]') as HTMLButtonElement).click();
    await until(fixture, () => el.querySelector('[data-testid="task-form-modal"] form') !== null);
    expect((el.querySelector('#task-title') as HTMLInputElement).value).toBe('Actividad 7');
    expect((el.querySelector('#task-instructions') as HTMLTextAreaElement).value).toBe('Paso previo');
    typeInto(el, '#task-title', 'Actividad editada');
    submitForm(el);
    const put = await nextMatch(fixture, http, isMethod('PUT', `${TASKS}/7`));
    expect(put.request.body.title).toBe('Actividad editada');
    expect(put.request.body.instructions).toBe('Paso previo');
    expect(put.request.body.dueDate).toBeNull();
    put.flush(fakeTask(7, { title: 'Actividad editada' }));
    (await nextMatch(fixture, http, isGet(TASKS))).flush(page([fakeTask(7, { title: 'Actividad editada' })], 10));
    await settle(fixture);
    expect(el.querySelector('[data-testid="task-form-modal"]')).toBeNull();
    expect(el.querySelector('tbody')?.textContent).toContain('Actividad editada');
  });

  it('Eliminar pide confirmación y envía DELETE', async () => {
    const { fixture, http, el } = await loaded([fakeTask(7)]);
    (el.querySelector('[data-testid="task-delete"]') as HTMLButtonElement).click();
    await until(fixture, () => el.querySelector('[data-testid="task-delete-confirm"]') !== null);
    expect(el.querySelector('#confirm-reason')).toBeNull();
    submitForm(el, '[data-testid="task-delete-confirm"] form');
    (await nextMatch(fixture, http, isMethod('DELETE', `${TASKS}/7`))).flush(null, { status: 204, statusText: 'No Content' });
    (await nextMatch(fixture, http, isGet(TASKS))).flush(page([], 10));
    await settle(fixture);
    expect(el.querySelector('[data-testid="task-delete-confirm"]')).toBeNull();
    expect(el.textContent).toContain('Aún no hay actividades');
  });

  it('crear exige título, envía fecha límite ISO y recarga', async () => {
    const { fixture, http, el } = await loaded([]);
    (el.querySelector('[data-testid="task-add"]') as HTMLButtonElement).click();
    await until(fixture, () => el.querySelector('[data-testid="task-form-modal"] form') !== null);
    submitForm(el);
    await until(fixture, () => el.textContent?.includes('Escribe el título') ?? false);
    http.expectNone(isMethod('POST', TASKS));

    typeInto(el, '#task-title', ' Control de herida ');
    typeInto(el, '#task-due', '2030-05-01T08:30');
    typeInto(el, '#task-instructions', ' Revisar apósito ');
    typeInto(el, '#task-precautions', 'No retirar sin indicación');
    submitForm(el);
    const post = await nextMatch(fixture, http, isMethod('POST', TASKS));
    expect(post.request.body.episodeId).toBe(4);
    expect(post.request.body.title).toBe('Control de herida');
    expect(post.request.body.instructions).toBe('Revisar apósito');
    expect(post.request.body.precautions).toBe('No retirar sin indicación');
    expect(post.request.body.relevantInfo).toBeUndefined();
    expect(post.request.body.dueDate).toMatch(/^2030-05-01T\d{2}:30:00\.000Z$/);
    post.flush(fakeTask(8), { status: 201, statusText: 'Created' });
    (await nextMatch(fixture, http, isGet(TASKS))).flush(page([fakeTask(8)], 10));
    await settle(fixture);
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
  });
});

describe('TasksPage (todos los episodios)', () => {
  it('no ofrece crear, no filtra por episodio y enlaza a cada episodio', async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: 'tasks', component: TasksPage }, { path: 'episodes/:id', children: [] }])],
    });
    loginWith(['tasks:read', 'tasks:write']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/tasks', TasksPage);
    const http = TestBed.inject(HttpTestingController);
    const req = await nextMatch(harness.fixture, http, isGet(TASKS));
    expect(req.request.params.has('episodeId')).toBe(false);
    req.flush(page([fakeTask(1, { episodeId: 4 })], 10));
    await settle(harness.fixture);
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelector('form')).toBeNull();
    expect(el.querySelector('td[data-label="Episodio"] a')?.getAttribute('href')).toBe('/episodes/4');
  });
});
