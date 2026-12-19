import { HttpRequest } from '@angular/common/http';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Handover, ProfesionalTurno, SessionStore, Tarea, Turno, UserSession } from '@cardiocare/shared';

/** Datos 100% ficticios para pruebas. */
export const fakeShift = (id: number, overrides: Partial<Turno> = {}): Turno => ({
  id,
  name: `Turno ficticio ${id}`,
  startsAt: '2020-01-01T08:00:00Z',
  endsAt: '2020-01-01T20:00:00Z',
  assignments: [],
  ...overrides,
});

export const fakeStaff: ProfesionalTurno[] = [
  { id: 1, username: 'admin', fullName: 'Administrador CardioCare', roles: ['ADMIN'] },
  { id: 2, username: 'enfermera1', fullName: 'Enfermera Demo Uno', roles: ['ENFERMERO'] },
  { id: 7, username: 'jefe1', fullName: 'Jefe Demo Turno', roles: ['JEFE_ENFERMERIA'] },
];

export const fakeAssignment = (userId: number) => {
  const person = fakeStaff.find((row) => row.id === userId);
  return {
    userId,
    username: person?.username ?? `user${userId}`,
    fullName: person?.fullName ?? `Profesional ${userId}`,
    roles: person?.roles ?? [],
  };
};

export const fakeHandover = (id: number, overrides: Partial<Handover> = {}): Handover => ({
  id,
  episodeId: 4,
  episode: {
    id: 4,
    patientId: 1,
    patientName: 'Paciente Demo Ficticio',
    patientDocument: 'CC 1000000009',
    patientBirthDate: '1960-03-15',
    patientSex: 'M',
    status: 'ACTIVE',
    admissionDate: '2026-12-01T08:00:00Z',
    dischargeDate: null,
  },
  deliveredBy: 2,
  deliveredByName: 'Enfermera Demo Uno',
  deliveredByRoles: ['ENFERMERO'],
  situation: `Situación ${id}`,
  background: `Antecedentes ${id}`,
  assessment: `Evaluación ${id}`,
  recommendation: `Recomendación ${id}`,
  deliveredAt: `2026-12-0${id}T10:00:00Z`,
  receivedBy: null,
  receivedAt: null,
  ...overrides,
});

export const fakeTask = (id: number, overrides: Partial<Tarea> = {}): Tarea => ({
  id,
  episodeId: 4,
  title: `Actividad ${id}`,
  status: 'PENDING',
  ...overrides,
});

export const page = <T>(content: T[], size = 10, totalElements = content.length, pageNumber = 0) => ({
  content,
  page: pageNumber,
  size,
  totalElements,
});
export function loginWith(permissions: string[], userId = 1): void {
  const user: UserSession = { id: userId, username: 'demo', roles: ['ENFERMERO'], permissions };
  TestBed.inject(SessionStore).set({ token: 't', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), user });
}

interface Fixture {
  detectChanges(): void;
  whenStable(): Promise<unknown>;
}

/** Espera trabajo pendiente y repinta. Solo con TODAS las peticiones respondidas (el resource cuenta como pendiente). */
export async function settle(fixture: Fixture): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

/** Sondea (repintando) hasta que se cumpla la condición; útil con peticiones aún abiertas. */
export async function until(fixture: Pick<Fixture, 'detectChanges'>, condition: () => boolean, tries = 100): Promise<void> {
  for (let i = 0; i < tries; i++) {
    fixture.detectChanges();
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('La condición no se cumplió a tiempo');
}

/** Espera (repintando) una petición pendiente que cumpla el predicado y la devuelve. */
export async function nextMatch(
  fixture: Pick<Fixture, 'detectChanges'>,
  http: HttpTestingController,
  predicate: (req: HttpRequest<unknown>) => boolean,
): Promise<TestRequest> {
  let found: TestRequest | undefined;
  await until(fixture, () => {
    found = http.match(predicate)[0];
    return found !== undefined;
  });
  return found as TestRequest;
}

export function typeInto(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

export function submitForm(el: HTMLElement, selector = 'form'): void {
  (el.querySelector(selector) as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
}

export const isGet = (url: string) => (r: HttpRequest<unknown>) => r.method === 'GET' && r.url === url;
export const isMethod = (method: string, url: string) => (r: HttpRequest<unknown>) => r.method === method && r.url === url;
