import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { fakeShift, isGet, isMethod, loginWith, nextMatch, page, settle, submitForm, typeInto, until } from '../shifts.testing';
import { ShiftList } from './shift-list';

const SHIFTS = '/api/shifts';

async function loaded(shifts = [fakeShift(1)], permissions = ['shifts:read', 'shifts:write'], userId = 1) {
  sessionStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  loginWith(permissions, userId);
  const fixture = TestBed.createComponent(ShiftList);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  (await nextMatch(fixture, http, isGet(SHIFTS))).flush(page(shifts));
  await settle(fixture);
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

describe('ShiftList', () => {
  it('muestra cada turno con sus profesionales y marca el propio', async () => {
    const { el } = await loaded([fakeShift(1, { assignments: [{ userId: 1 }, { userId: 2 }] })]);
    const text = el.querySelector('li')?.textContent ?? '';
    expect(text).toContain('Turno ficticio 1');
    expect(text).toContain('Profesional #1 (tú)');
    expect(text).toContain('Profesional #2');
    expect(text).not.toContain('Profesional #2 (tú)');
  });

  it('marca "En curso" solo el turno vigente', async () => {
    const now = Date.now();
    const { el } = await loaded([
      fakeShift(1),
      fakeShift(2, { startsAt: new Date(now - 3_600_000).toISOString(), endsAt: new Date(now + 3_600_000).toISOString() }),
    ]);
    const items = Array.from(el.querySelectorAll('.shifts > li'));
    expect(items.map((li) => li.textContent?.includes('En curso'))).toEqual([false, true]);
  });

  it('sin shifts:write no hay formularios', async () => {
    const { el } = await loaded([fakeShift(1)], ['shifts:read']);
    expect(el.querySelector('form')).toBeNull();
  });

  it('un turno con el fin antes del inicio se bloquea en el cliente', async () => {
    const { fixture, el, http } = await loaded([]);
    typeInto(el, '#shift-name', 'Turno X');
    typeInto(el, '#shift-start', '2030-01-01T20:00');
    typeInto(el, '#shift-end', '2030-01-01T08:00');
    submitForm(el, 'form[aria-label="Nuevo turno"]');
    await until(fixture, () => el.textContent?.includes('El fin debe ser posterior al inicio') ?? false);
    http.expectNone(isMethod('POST', SHIFTS));
  });

  it('crea un turno con fechas ISO y recarga la lista', async () => {
    const { fixture, el, http } = await loaded([]);
    typeInto(el, '#shift-name', ' Turno noche ');
    typeInto(el, '#shift-start', '2030-01-01T19:00');
    typeInto(el, '#shift-end', '2030-01-02T07:00');
    submitForm(el, 'form[aria-label="Nuevo turno"]');
    const post = await nextMatch(fixture, http, isMethod('POST', SHIFTS));
    expect(post.request.body.name).toBe('Turno noche');
    expect(post.request.body.startsAt).toMatch(/^2030-01-0[12]T\d{2}:00:00\.000Z$/);
    post.flush(fakeShift(9), { status: 201, statusText: 'Created' });
    (await nextMatch(fixture, http, isGet(SHIFTS))).flush(page([fakeShift(9)]));
    await settle(fixture);
    expect(el.querySelectorAll('.shifts > li').length).toBe(1);
  });

  it('"Asignarme" envía el identificador de la sesión y desaparece si ya estás asignado', async () => {
    const { fixture, el, http } = await loaded([fakeShift(1, { assignments: [{ userId: 2 }] })], ['shifts:read', 'shifts:write'], 7);
    const me = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Asignarme')) as HTMLButtonElement;
    me.click();
    const post = await nextMatch(fixture, http, isMethod('POST', `${SHIFTS}/1/assignments`));
    expect(post.request.body).toEqual({ userId: 7 });
    post.flush(fakeShift(1, { assignments: [{ userId: 2 }, { userId: 7 }] }));
    (await nextMatch(fixture, http, isGet(SHIFTS))).flush(page([fakeShift(1, { assignments: [{ userId: 2 }, { userId: 7 }] })]));
    await settle(fixture);
    expect(Array.from(el.querySelectorAll('button')).some((b) => b.textContent?.includes('Asignarme'))).toBe(false);
  });

  it('asignar por identificador valida el número y un 409 muestra un mensaje fijo', async () => {
    const { fixture, el, http } = await loaded([fakeShift(1)]);
    typeInto(el, '#assign-1', 'abc');
    submitForm(el, 'cc-shift-assign form');
    await until(fixture, () => el.textContent?.includes('número entero positivo') ?? false);
    http.expectNone(isMethod('POST', `${SHIFTS}/1/assignments`));

    typeInto(el, '#assign-1', '2');
    submitForm(el, 'cc-shift-assign form');
    (await nextMatch(fixture, http, isMethod('POST', `${SHIFTS}/1/assignments`))).flush({ detail: 'interno' }, { status: 409, statusText: 'Conflict' });
    await until(fixture, () => el.querySelector('[data-testid="assign-error"]') !== null);
    expect(el.querySelector('[data-testid="assign-error"]')?.textContent).toContain('ya está asignado');
    expect(el.textContent).not.toContain('interno');
  });
});
