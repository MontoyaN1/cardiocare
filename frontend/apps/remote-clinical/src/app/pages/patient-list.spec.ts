import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { fakePage, fakePatient, loginWith, settle, until } from './pages.testing';
import { PatientList } from './patient-list';

async function setup(url = '/', permissions: string[] = ['patients:read']) {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([
        { path: '', component: PatientList },
        { path: 'new', children: [] },
        { path: ':id', children: [] },
      ]),
    ],
  });
  loginWith(permissions);
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url, PatientList);
  harness.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const el = harness.routeNativeElement as HTMLElement;
  const listRequest = () => http.expectOne((r) => r.url === '/api/patients');
  return { harness, http, el, listRequest, router: TestBed.inject(Router) };
}

async function nextRequest(harness: RouterTestingHarness, http: HttpTestingController, predicate: (r: HttpRequest<unknown>) => boolean) {
  let found: TestRequest | undefined;
  await until(harness, () => {
    found = http.match((r) => r.url === '/api/patients' && predicate(r))[0];
    return found !== undefined;
  });
  return found as TestRequest;
}

const rows = (el: HTMLElement) => Array.from(el.querySelectorAll('tbody tr'));

describe('PatientList', () => {
  it('muestra cargando y luego una fila por paciente con etiquetas para la vista de cards', async () => {
    const { el, harness, listRequest } = await setup();
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Cargando');
    listRequest().flush(fakePage([fakePatient(1), fakePatient(2)], 0, 10, 2));
    await settle(harness);
    expect(rows(el).length).toBe(2);
    expect(rows(el)[0].querySelector('td[data-label="Nombre"]')?.textContent).toContain('Nombre1 Apellido1');
    expect(rows(el)[0].querySelector('td[data-label="Documento"]')?.textContent).toContain('CC 9000000001');
    expect(el.querySelector('cc-paginator')?.textContent).toContain('Mostrando 1–2 de 2');
  });

  it('pide página, tamaño y búsqueda tomados de la URL', async () => {
    const { listRequest } = await setup('/?page=2&size=5&q=ana');
    const req = listRequest();
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('size')).toBe('5');
    expect(req.request.params.get('q')).toBe('ana');
    req.flush(fakePage([], 2, 5, 11));
  });

  it('parámetros inválidos de la URL se reemplazan por valores seguros', async () => {
    const { listRequest } = await setup('/?page=-3&size=abc');
    const req = listRequest();
    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe('10');
    expect(req.request.params.has('q')).toBe(false);
    req.flush(fakePage([]));
  });

  it('Siguiente cambia la página en la URL y vuelve a consultar', async () => {
    const { el, harness, listRequest, http, router } = await setup('/?size=5');
    listRequest().flush(fakePage([fakePatient(1)], 0, 5, 12));
    await settle(harness);
    (el.querySelectorAll('cc-paginator nav button')[1] as HTMLButtonElement).click();
    const req = await nextRequest(harness, http, (r) => r.params.get('page') === '1');
    expect(router.url).toContain('page=1');
    expect(req.request.params.get('size')).toBe('5');
    req.flush(fakePage([fakePatient(6)], 1, 5, 12));
  });

  it('buscar reinicia a la página 0 y envía q', async () => {
    const { el, harness, listRequest, http } = await setup('/?page=3');
    listRequest().flush(fakePage([], 3, 10, 0));
    await settle(harness);
    const input = el.querySelector('#patient-search') as HTMLInputElement;
    input.value = '  Pedro ';
    input.dispatchEvent(new Event('input'));
    (el.querySelector('form[role="search"]') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    const req = await nextRequest(harness, http, (r) => r.params.get('q') === 'Pedro');
    expect(req.request.params.get('page')).toBe('0');
    req.flush(fakePage([fakePatient(3, { firstName: 'Pedro' })], 0, 10, 1));
  });

  it('sin resultados con búsqueda: mensaje específico', async () => {
    const { el, harness, listRequest } = await setup('/?q=zzz');
    listRequest().flush(fakePage([]));
    await settle(harness);
    expect(el.textContent).toContain('Ningún paciente coincide');
    expect(el.querySelector('table')).toBeNull();
  });

  it('error del servidor: alerta con Reintentar que vuelve a pedir', async () => {
    const { el, harness, listRequest, http } = await setup();
    listRequest().flush({ detail: 'dato clínico' }, { status: 500, statusText: 'Server Error' });
    await settle(harness);
    const alert = el.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('No se pudo cargar la lista');
    expect(alert?.textContent).not.toContain('dato clínico');
    (alert?.querySelector('button') as HTMLButtonElement).click();
    const again = await nextRequest(harness, http, () => true);
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Cargando');
    again.flush(fakePage([fakePatient(1)]));
  });

  it('"Nuevo paciente" no aparece sin patients:write', async () => {
    const a = await setup('/', ['patients:read']);
    a.listRequest().flush(fakePage([]));
    await settle(a.harness);
    expect(a.el.textContent).not.toContain('Nuevo paciente');
  });

  it('con patients:write se ofrece "Nuevo paciente"', async () => {
    const { el, harness, listRequest } = await setup('/', ['patients:read', 'patients:write']);
    listRequest().flush(fakePage([]));
    await settle(harness);
    expect(el.textContent).toContain('Nuevo paciente');
  });
});
