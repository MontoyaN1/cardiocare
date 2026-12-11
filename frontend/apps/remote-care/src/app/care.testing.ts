import { HttpRequest } from '@angular/common/http';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Nota, RegistroVital, SessionStore, Tarea, UserSession } from '@cardiocare/shared';

/** Datos 100% ficticios para pruebas. */
export const fakeVital = (id: number, overrides: Partial<RegistroVital> = {}): RegistroVital => ({
  id,
  episodeId: 4,
  professionalId: 2,
  heartRate: 80,
  recordedAt: `2026-12-0${id}T10:00:00Z`,
  ...overrides,
});

export const fakeNote = (id: number, overrides: Partial<Nota> = {}): Nota => ({
  id,
  episodeId: 4,
  professionalId: 1,
  content: `Nota ficticia ${id}`,
  createdAt: `2026-12-0${id}T10:00:00Z`,
  ...overrides,
});

export const fakeTask = (id: number, overrides: Partial<Tarea> = {}): Tarea => ({
  id,
  episodeId: 4,
  title: `Actividad ${id}`,
  status: 'PENDING',
  ...overrides,
});

export const page = <T>(content: T[], size = 50, totalElements = content.length, pageNumber = 0) => ({
  content,
  page: pageNumber,
  size,
  totalElements,
});

export function loginWith(permissions: string[]): void {
  const user: UserSession = { id: 1, username: 'demo', roles: ['ENFERMERO'], permissions };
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
