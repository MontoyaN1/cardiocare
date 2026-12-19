import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NoticeService } from '@cardiocare/shared';
import { fakeHandover, isGet, isMethod, loginWith, nextMatch, page, settle, submitForm, typeInto, until } from '../shifts.testing';
import { HandoverForm } from './handover-form';

const HANDOVERS = '/api/shift-handovers';

async function setup(permissions = ['handovers:read', 'handovers:write']) {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'handovers/new', component: HandoverForm },
        { path: 'handovers', children: [] },
      ]),
    ],
  });
  loginWith(permissions, 2);
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/handovers/new', HandoverForm);
  harness.detectChanges();
  return { harness, el: harness.routeNativeElement as HTMLElement, http: TestBed.inject(HttpTestingController), router: TestBed.inject(Router) };
}

function fillSbar(el: HTMLElement): void {
  typeInto(el, '#ho-situation', '  Estable.  ');
  typeInto(el, '#ho-background', 'Sin complicaciones.');
  typeInto(el, '#ho-assessment', 'Evolución favorable.');
  typeInto(el, '#ho-recommendation', 'Controles por turno.');
}

describe('HandoverForm (SBAR)', () => {
  it('las 4 secciones y el episodio son obligatorios: sin ellos no se envía', async () => {
    const { harness, el, http } = await setup();
    submitForm(el);
    await until(harness, () => el.textContent?.includes('Completa la sección Recomendación') ?? false);
    for (const t of ['Indica el episodio', 'Completa la sección Situación', 'Completa la sección Antecedentes', 'Completa la sección Evaluación']) {
      expect(el.textContent).toContain(t);
    }
    http.expectNone(isMethod('POST', HANDOVERS));
  });

  it('una sola sección vacía basta para bloquear el envío', async () => {
    const { harness, el, http } = await setup();
    typeInto(el, '#ho-episode', '4');
    fillSbar(el);
    typeInto(el, '#ho-assessment', '   ');
    submitForm(el);
    await until(harness, () => el.textContent?.includes('Completa la sección Evaluación') ?? false);
    http.expectNone(isMethod('POST', HANDOVERS));
  });

  it('sin episodes:read pide el identificador; el episodio debe ser un entero positivo', async () => {
    const { harness, el, http } = await setup();
    expect(el.querySelector('select#ho-episode')).toBeNull();
    typeInto(el, '#ho-episode', 'x1');
    fillSbar(el);
    submitForm(el);
    await until(harness, () => el.textContent?.includes('número entero positivo') ?? false);
    http.expectNone(isMethod('POST', HANDOVERS));
  });

  it('con episodes:read ofrece solo los activos por nombre y muestra la vista previa al elegir', async () => {
    const { harness, el, http } = await setup(['handovers:read', 'handovers:write', 'episodes:read']);
    (await nextMatch(harness, http, isGet('/api/care-episodes'))).flush(
      page([
        {
          id: 4,
          patientId: 1,
          patientName: 'Ana Ficticia Ruiz',
          patientDocument: 'CC 1000000009',
          patientBirthDate: '1960-03-15',
          patientSex: 'F',
          status: 'ACTIVE',
          admissionDate: '2026-12-08T10:00:00Z',
        },
        { id: 3, patientId: 2, patientName: 'Otro Paciente', status: 'CLOSED', admissionDate: '2026-10-01T10:00:00Z' },
      ]),
    );
    await settle(harness.fixture);
    const options = Array.from(el.querySelectorAll('select#ho-episode option')).map((o) => o.textContent?.trim());
    expect(options.length).toBe(2); // placeholder + 1 activo
    expect(options[1]).toContain('Ana Ficticia Ruiz');
    expect(el.querySelector('[data-testid="episode-preview"]')).toBeNull();

    const select = el.querySelector('select#ho-episode') as HTMLSelectElement;
    select.value = '4';
    select.dispatchEvent(new Event('input'));
    select.dispatchEvent(new Event('change'));
    await settle(harness.fixture);
    const preview = el.querySelector('[data-testid="episode-preview"]')?.textContent ?? '';
    expect(preview).toContain('Ana Ficticia Ruiz');
    expect(preview).toContain('CC 1000000009');
    expect(preview).toContain('Femenino');
    expect(preview).toContain('#4');
  });

  it('envía el cuerpo SBAR recortado, avisa y vuelve a la lista', async () => {
    const { harness, el, http, router } = await setup();
    typeInto(el, '#ho-episode', ' 4 ');
    fillSbar(el);
    submitForm(el);
    const post = await nextMatch(harness, http, isMethod('POST', HANDOVERS));
    expect(post.request.body).toEqual({
      episodeId: 4,
      situation: 'Estable.',
      background: 'Sin complicaciones.',
      assessment: 'Evolución favorable.',
      recommendation: 'Controles por turno.',
    });
    post.flush(fakeHandover(9), { status: 201, statusText: 'Created' });
    await until(harness, () => router.url === '/handovers');
    expect(TestBed.inject(NoticeService).notice()?.message).toContain('pendiente de confirmación');
  });

  it('un 400/404 del servidor muestra mensajes fijos, no el cuerpo', async () => {
    const { harness, el, http } = await setup();
    typeInto(el, '#ho-episode', '999');
    fillSbar(el);
    submitForm(el);
    (await nextMatch(harness, http, isMethod('POST', HANDOVERS))).flush({ detail: 'interno' }, { status: 404, statusText: 'Not Found' });
    await until(harness, () => el.querySelector('[data-testid="handover-error"]') !== null);
    expect(el.querySelector('[data-testid="handover-error"]')?.textContent).toContain('El episodio no existe');
    expect(el.textContent).not.toContain('interno');
  });
});
