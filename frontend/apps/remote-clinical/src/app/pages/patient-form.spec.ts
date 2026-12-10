import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NoticeService } from '@cardiocare/shared';
import { loginWith, nextMatch, submitForm, typeInto, until } from './pages.testing';
import { PatientForm } from './patient-form';

async function setup() {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'new', component: PatientForm },
        { path: ':id', children: [] },
      ]),
    ],
  });
  loginWith(['patients:read', 'patients:write']);
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/new', PatientForm);
  harness.detectChanges();
  const el = harness.routeNativeElement as HTMLElement;
  return { harness, el, http: TestBed.inject(HttpTestingController), router: TestBed.inject(Router) };
}

function fill(el: HTMLElement): void {
  typeInto(el, '#pf-docnumber', ' 8000000001 ');
  typeInto(el, '#pf-first', 'Ana');
  typeInto(el, '#pf-last', 'Prueba');
}

const post = (r: { method: string; url: string }) => r.method === 'POST' && r.url === '/api/patients';

describe('PatientForm', () => {
  it('con campos obligatorios vacíos muestra errores y no envía', async () => {
    const { harness, el, http } = await setup();
    submitForm(el);
    await until(harness, () => el.textContent?.includes('Ingresa el número de documento') ?? false);
    expect(el.textContent).toContain('Ingresa los nombres');
    expect(el.textContent).toContain('Ingresa los apellidos');
    http.expectNone(post);
  });

  it('fecha de nacimiento futura se rechaza', async () => {
    const { harness, el, http } = await setup();
    fill(el);
    typeInto(el, '#pf-birth', '2999-01-01');
    submitForm(el);
    await until(harness, () => el.textContent?.includes('La fecha no puede ser futura') ?? false);
    http.expectNone(post);
  });

  it('envía el cuerpo recortado, avisa y navega al detalle creado', async () => {
    const { harness, el, http, router } = await setup();
    fill(el);
    submitForm(el);
    const req = await nextMatch(harness, http, post);
    expect(req.request.body).toEqual({
      documentType: 'CC',
      documentNumber: '8000000001',
      firstName: 'Ana',
      lastName: 'Prueba',
    });
    req.flush({ id: 77, documentType: 'CC', documentNumber: '8000000001', firstName: 'Ana', lastName: 'Prueba' }, { status: 201, statusText: 'Created' });
    await until(harness, () => router.url === '/77');
    expect(TestBed.inject(NoticeService).notice()?.message).toContain('Paciente registrado');
  });

  it('409 marca el número de documento como duplicado sin mostrar el cuerpo del servidor', async () => {
    const { harness, el, http } = await setup();
    fill(el);
    submitForm(el);
    const req = await nextMatch(harness, http, post);
    req.flush({ detail: 'detalle interno' }, { status: 409, statusText: 'Conflict' });
    await until(harness, () => el.textContent?.includes('Ya existe un paciente con ese tipo y número de documento.') ?? false);
    expect(el.textContent).not.toContain('detalle interno');
    expect(el.querySelector('[data-testid="form-error"]')).toBeNull();
  });

  it('500 muestra un mensaje fijo, no el cuerpo', async () => {
    const { harness, el, http } = await setup();
    fill(el);
    submitForm(el);
    const req = await nextMatch(harness, http, post);
    req.flush({ detail: 'secreto del servidor' }, { status: 500, statusText: 'Server Error' });
    await until(harness, () => el.querySelector('[data-testid="form-error"]') !== null);
    expect(el.querySelector('[data-testid="form-error"]')?.textContent).toContain('No se pudo registrar el paciente');
    expect(el.textContent).not.toContain('secreto del servidor');
  });
});
