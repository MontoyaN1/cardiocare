import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { fakeAssignment, fakeShift, fakeStaff, isGet, isMethod, loginWith, nextMatch, page, settle, submitForm, typeInto, until } from '../shifts.testing';
import { ShiftList } from './shift-list';

const SHIFTS = '/api/shifts';
const STAFF = '/api/shift-staff';

async function loaded(shifts = [fakeShift(1)], permissions = ['shifts:read', 'shifts:write'], userId = 1) {
  sessionStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  loginWith(permissions, userId);
  const fixture = TestBed.createComponent(ShiftList);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  (await nextMatch(fixture, http, isGet(SHIFTS))).flush(page(shifts));
  (await nextMatch(fixture, http, isGet(STAFF))).flush(fakeStaff);
  await settle(fixture);
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

describe('ShiftList', () => {
  it('muestra cada turno en la tabla con sus profesionales y marca el propio al verlo', async () => {
    const { fixture, el } = await loaded([fakeShift(1, { assignments: [fakeAssignment(1), fakeAssignment(2)] })]);
    expect(el.querySelector('[data-testid="shift-list"]')?.textContent).toContain('Turno ficticio 1');
    expect(el.querySelector('[data-testid="shift-add"]')?.textContent).toContain('Agregar turno');
    expect(el.querySelector('cc-paginator')).toBeNull();
    expect(el.querySelector('[data-testid="shift-filter-toggle"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="shift-filter"]')).toBeNull();
    (el.querySelector('[data-testid="shift-filter-toggle"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="shift-filter"]')).not.toBeNull();
    expect(el.querySelector('h1')).toBeNull();
    expect(el.textContent).not.toContain('Asignaciones del equipo');
    (el.querySelector('[aria-label="Ver Turno ficticio 1"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const view = el.querySelector('[data-testid="shift-view"]');
    expect(view?.textContent).toContain('Administrador CardioCare (tú)');
    expect(view?.textContent).toContain('Enfermera Demo Uno');
    expect(view?.textContent).not.toContain('Profesional #');
    (el.querySelector('[aria-label="Ver datos de Enfermera Demo Uno"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const person = el.querySelector('[data-testid="shift-person"]');
    expect(person?.textContent).toContain('Enfermera Demo Uno');
    expect(person?.textContent).toContain('enfermera1');
    expect(person?.textContent).toContain('Enfermería');
    expect(person?.textContent).toContain('Cubre este turno');
  });

  it('filtra por nombre, estado, asignación y fechas', async () => {
    const now = Date.now();
    const { fixture, el } = await loaded([
      fakeShift(1, { name: 'Noche UCI', assignments: [fakeAssignment(1)] }),
      fakeShift(2, {
        name: 'Día demo',
        startsAt: new Date(now - 3_600_000).toISOString(),
        endsAt: new Date(now + 3_600_000).toISOString(),
        assignments: [],
      }),
    ]);
    (el.querySelector('[data-testid="shift-filter-toggle"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    typeInto(el, '#shift-filter-name', 'noche');
    fixture.detectChanges();
    expect(Array.from(el.querySelectorAll('[data-testid="shift-list"] tbody tr')).map((row) => row.textContent)).toEqual([
      expect.stringContaining('Noche UCI'),
    ]);

    typeInto(el, '#shift-filter-name', '');
    typeInto(el, '#shift-filter-status', 'current');
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="shift-list"]')?.textContent).toContain('Día demo');
    expect(el.querySelector('[data-testid="shift-list"]')?.textContent).not.toContain('Noche UCI');

    typeInto(el, '#shift-filter-status', 'all');
    typeInto(el, '#shift-filter-assignment', 'unassigned');
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="shift-list"]')?.textContent).toContain('Día demo');
    expect(el.querySelector('[data-testid="shift-list"]')?.textContent).not.toContain('Noche UCI');

    typeInto(el, '#shift-filter-assignment', 'all');
    typeInto(el, '#shift-filter-from', '2030-01-01');
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="shift-list"]')).toBeNull();
    expect(el.textContent).toContain('Ningún turno coincide con el filtro.');

    (el.querySelector('[data-testid="shift-filter-clear"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('[data-testid="shift-list"] tbody tr').length).toBe(2);

    (el.querySelector('[data-testid="shift-filter-toggle"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="shift-filter"]')).toBeNull();
  });

  it('marca "En curso" solo el turno vigente', async () => {
    const now = Date.now();
    const { el } = await loaded([
      fakeShift(1),
      fakeShift(2, { startsAt: new Date(now - 3_600_000).toISOString(), endsAt: new Date(now + 3_600_000).toISOString() }),
    ]);
    const rows = Array.from(el.querySelectorAll('[data-testid="shift-list"] tbody tr'));
    expect(rows.map((row) => row.textContent?.includes('En curso'))).toEqual([false, true]);
  });

  it('sin shifts:write no hay alta ni edición', async () => {
    const { el } = await loaded([fakeShift(1)], ['shifts:read']);
    expect(el.querySelector('[data-testid="shift-add"]')).toBeNull();
    expect(el.querySelector('[aria-label="Editar Turno ficticio 1"]')).toBeNull();
    expect(el.querySelector('form[aria-label="Agregar turno"]')).toBeNull();
    expect(el.querySelector('cc-shift-assign')).toBeNull();
  });

  it('un turno con el fin antes del inicio se bloquea en el cliente', async () => {
    const { fixture, el, http } = await loaded([]);
    (el.querySelector('[data-testid="shift-add"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    typeInto(el, '#shift-name', 'Turno X');
    typeInto(el, '#shift-start', '2030-01-01T20:00');
    typeInto(el, '#shift-end', '2030-01-01T08:00');
    submitForm(el, 'form[aria-label="Agregar turno"]');
    await until(fixture, () => el.textContent?.includes('El fin debe ser posterior al inicio') ?? false);
    http.expectNone(isMethod('POST', SHIFTS));
  });

  it('crea un turno con fechas ISO y recarga la lista', async () => {
    const { fixture, el, http } = await loaded([]);
    (el.querySelector('[data-testid="shift-add"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    typeInto(el, '#shift-name', ' Turno noche ');
    typeInto(el, '#shift-start', '2030-01-01T19:00');
    typeInto(el, '#shift-end', '2030-01-02T07:00');
    submitForm(el, 'form[aria-label="Agregar turno"]');
    const post = await nextMatch(fixture, http, isMethod('POST', SHIFTS));
    expect(post.request.body.name).toBe('Turno noche');
    expect(post.request.body.startsAt).toMatch(/^2030-01-0[12]T\d{2}:00:00\.000Z$/);
    post.flush(fakeShift(9), { status: 201, statusText: 'Created' });
    (await nextMatch(fixture, http, isGet(SHIFTS))).flush(page([fakeShift(9)]));
    await settle(fixture);
    expect(el.querySelectorAll('[data-testid="shift-list"] tbody tr').length).toBe(1);
  });

  it('Ver solo muestra información, sin controles de asignación', async () => {
    const { fixture, el } = await loaded([fakeShift(1, { assignments: [fakeAssignment(1)] })]);
    (el.querySelector('[aria-label="Ver Turno ficticio 1"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const view = el.querySelector('[data-testid="shift-view"]');
    expect(view?.querySelector('[data-testid="shift-staff-select"]')).toBeNull();
    expect(view?.querySelector('cc-shift-assign')).toBeNull();
    expect(Array.from(view?.querySelectorAll('button') ?? []).some((b) => b.textContent?.includes('Asignar'))).toBe(false);
  });

  it('"Asignarme" en Editar queda en borrador hasta Guardar', async () => {
    const { fixture, el, http } = await loaded([fakeShift(1, { assignments: [fakeAssignment(2)] })], ['shifts:read', 'shifts:write'], 7);
    (el.querySelector('[aria-label="Editar Turno ficticio 1"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const me = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Asignarme')) as HTMLButtonElement;
    me.click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="shift-form"]')?.textContent).toContain('Jefe Demo Turno (tú)');
    http.expectNone(isMethod('POST', `${SHIFTS}/1/assignments`));
    expect(Array.from(el.querySelectorAll('button')).some((b) => b.textContent?.includes('Asignarme'))).toBe(false);

    (el.querySelector('[data-testid="shift-save"]') as HTMLButtonElement).click();
    (await nextMatch(fixture, http, isMethod('PATCH', `${SHIFTS}/1`))).flush(fakeShift(1, { assignments: [fakeAssignment(2)] }));
    const post = await nextMatch(fixture, http, isMethod('POST', `${SHIFTS}/1/assignments`));
    expect(post.request.body).toEqual({ userId: 7 });
    post.flush(fakeShift(1, { assignments: [fakeAssignment(2), fakeAssignment(7)] }));
    (await nextMatch(fixture, http, isGet(SHIFTS))).flush(page([fakeShift(1, { assignments: [fakeAssignment(2), fakeAssignment(7)] })]));
    await settle(fixture);
    expect(el.querySelector('[data-testid="shift-form"]')).toBeNull();
  });

  it('en Editar quitar un profesional solo se confirma al Guardar', async () => {
    const { fixture, el, http } = await loaded([fakeShift(1, { assignments: [fakeAssignment(1), fakeAssignment(2)] })]);
    (el.querySelector('[aria-label="Editar Turno ficticio 1"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const form = el.querySelector('[data-testid="shift-form"]') as HTMLElement;
    expect(form.querySelector('[data-testid="shift-save"]')?.textContent).toContain('Guardar');
    (form.querySelector('[aria-label="Quitar a Enfermera Demo Uno"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(form.querySelector('[aria-label="Quitar a Enfermera Demo Uno"]')).toBeNull();
    expect(form.querySelector('.person-chip')?.textContent).toContain('Administrador CardioCare');
    http.expectNone(isMethod('DELETE', `${SHIFTS}/1/assignments/2`));
    expect(el.textContent).not.toContain('Profesional quitado del turno');

    (form.querySelector('[data-testid="shift-save"]') as HTMLButtonElement).click();
    (await nextMatch(fixture, http, isMethod('PATCH', `${SHIFTS}/1`))).flush(fakeShift(1, { assignments: [fakeAssignment(1), fakeAssignment(2)] }));
    const del = await nextMatch(fixture, http, isMethod('DELETE', `${SHIFTS}/1/assignments/2`));
    del.flush(fakeShift(1, { assignments: [fakeAssignment(1)] }));
    (await nextMatch(fixture, http, isGet(SHIFTS))).flush(page([fakeShift(1, { assignments: [fakeAssignment(1)] })]));
    await settle(fixture);
    expect(el.querySelector('[data-testid="shift-form"]')).toBeNull();
  });

  it('el alta permite elegir un profesional registrado y lo asigna al crear', async () => {
    const { fixture, el, http } = await loaded([]);
    (el.querySelector('[data-testid="shift-add"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('#shift-create-staff')?.textContent).toContain('Administrador CardioCare');
    typeInto(el, '#shift-name', 'Turno con equipo');
    typeInto(el, '#shift-start', '2030-01-01T19:00');
    typeInto(el, '#shift-end', '2030-01-02T07:00');
    typeInto(el, '#shift-create-staff', '2');
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Agregar al turno')) as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="shift-form"]')?.textContent).toContain('Enfermera Demo Uno');
    submitForm(el, 'form[aria-label="Agregar turno"]');
    const post = await nextMatch(fixture, http, isMethod('POST', SHIFTS));
    post.flush(fakeShift(9, { name: 'Turno con equipo' }), { status: 201, statusText: 'Created' });
    const assign = await nextMatch(fixture, http, isMethod('POST', `${SHIFTS}/9/assignments`));
    expect(assign.request.body).toEqual({ userId: 2 });
    assign.flush(fakeShift(9, { name: 'Turno con equipo', assignments: [fakeAssignment(2)] }));
    (await nextMatch(fixture, http, isGet(SHIFTS))).flush(page([fakeShift(9, { name: 'Turno con equipo', assignments: [fakeAssignment(2)] })]));
    await settle(fixture);
    expect(el.querySelector('[data-testid="shift-list"]')?.textContent).toContain('Turno con equipo');
  });
});
