import { PaginaPacientes, Paciente, SessionStore, UserSession } from '@cardiocare/shared';
import { HttpRequest } from '@angular/common/http';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

/** Datos 100% ficticios para pruebas. */
export function fakePatient(id: number, overrides: Partial<Paciente> = {}): Paciente {
  return {
    id,
    documentType: 'CC',
    documentNumber: `900000000${id}`,
    firstName: `Nombre${id}`,
    lastName: `Apellido${id}`,
    birthDate: '1980-02-03',
    sex: 'F',
    createdAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

export function fakePage(content: Paciente[], page = 0, size = 10, totalElements = content.length): PaginaPacientes {
  return { content, page, size, totalElements };
}

interface Renderer {
  detectChanges(): void;
}

/**
 * Espera a que el trabajo pendiente termine y repinta. Solo usar cuando NO hay peticiones HTTP
 * sin responder (el resource las cuenta como trabajo pendiente y `whenStable` no resolvería).
 */
export async function settle(harness: Renderer & { fixture: { whenStable(): Promise<unknown> } }): Promise<void> {
  await harness.fixture.whenStable();
  harness.detectChanges();
}

/** Sondea (repintando) hasta que se cumpla la condición; útil con peticiones aún abiertas. */
export async function until(harness: Renderer, condition: () => boolean, tries = 100): Promise<void> {
  for (let i = 0; i < tries; i++) {
    harness.detectChanges();
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('La condición no se cumplió a tiempo');
}

/** Espera (repintando) a que exista una petición pendiente que cumpla el predicado y la devuelve. */
export async function nextMatch(
  harness: Renderer,
  http: HttpTestingController,
  predicate: (req: HttpRequest<unknown>) => boolean,
): Promise<TestRequest> {
  let found: TestRequest | undefined;
  await until(harness, () => {
    found = http.match(predicate)[0];
    return found !== undefined;
  });
  return found as TestRequest;
}

/** Escribe en un input como lo haría una persona. */
export function typeInto(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector(selector) as HTMLInputElement | HTMLSelectElement;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

export function submitForm(el: HTMLElement, selector = 'form'): void {
  (el.querySelector(selector) as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
}

export function loginWith(permissions: string[]): void {
  const user: UserSession = { id: 1, username: 'demo', roles: ['ENFERMERO'], permissions };
  TestBed.inject(SessionStore).set({ token: 't', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), user });
}
