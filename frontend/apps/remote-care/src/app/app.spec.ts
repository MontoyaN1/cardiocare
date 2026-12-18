import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { App } from './app';
import { fakeNote, fakeTask, fakeVital, isGet, loginWith, nextMatch, page, settle } from './care.testing';
import { CareHome } from './pages/care-home';
import { EpisodeCare } from './pages/episode-care';

const episode = (id: number, patientId: number, status: 'ACTIVE' | 'CLOSED' = 'ACTIVE') => ({
  id,
  patientId,
  status,
  admissionDate: '2026-12-05T10:00:00Z',
});

function configure() {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      // El shell monta las rutas bajo /care; la raíz neutra imita su inicio (destino de las redirecciones de los guards).
      provideRouter([{ path: 'care', children: routes }, { path: '', pathMatch: 'full', children: [] }]),
    ],
  });
}

describe('remote-care (rutas)', () => {
  beforeEach(configure);

  it('sin ningún permiso de cuidado la raíz no se muestra', async () => {
    loginWith(['patients:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/care');
    expect((harness.routeNativeElement as HTMLElement | null)?.querySelector('cc-care-home') ?? null).toBeNull();
  });

  it('actividades exige tasks:read', async () => {
    loginWith(['vitals:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/care/tasks');
    expect((harness.routeNativeElement as HTMLElement | null)?.querySelector('cc-tasks-page') ?? null).toBeNull();
  });

  it('el modo independiente muestra su etiqueta', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('modo independiente');
  });
});

describe('CareHome', () => {
  beforeEach(configure);

  it('sin episodes:read explica la limitación y ofrece las actividades', async () => {
    loginWith(['tasks:read', 'vitals:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/care', CareHome);
    harness.detectChanges();
    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="no-episodes"]')?.textContent).toContain('Sin permiso para listar episodios');
    expect(el.textContent).toContain('Actividades');
  });

  it('lista episodios con nombre de paciente si hay patients:read y "Paciente #id" si no', async () => {
    loginWith(['episodes:read', 'patients:read', 'vitals:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/care', CareHome);
    const http = TestBed.inject(HttpTestingController);
    (await nextMatch(harness.fixture, http, isGet('/api/care-episodes'))).flush(
      page([episode(1, 10, 'CLOSED'), episode(2, 11), episode(3, 99)]),
    );
    (await nextMatch(harness.fixture, http, isGet('/api/patients'))).flush(
      page([
        { id: 10, firstName: 'Ana', lastName: 'Ficticia', documentType: 'CC', documentNumber: '1' },
        { id: 11, firstName: 'Luis', lastName: 'Demo', documentType: 'CC', documentNumber: '2' },
      ]),
    );
    await settle(harness.fixture);
    const el = harness.routeNativeElement as HTMLElement;
    const rows = Array.from(el.querySelectorAll('tbody tr')).map((r) => r.querySelector('td')?.textContent?.trim());
    // Activos primero; el cerrado al final.
    expect(rows).toEqual(['Paciente #99', 'Luis Demo', 'Ana Ficticia']);
    expect(el.querySelector('td[data-label="Acción"] a')?.getAttribute('href')).toMatch(/\/care\/episodes\/\d+$/);
  });
});

describe('EpisodeCare', () => {
  beforeEach(configure);

  async function open(permissions: string[], closed = false) {
    loginWith(permissions);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/care/episodes/4', EpisodeCare);
    const http = TestBed.inject(HttpTestingController);
    const el = harness.routeNativeElement as HTMLElement;
    if (permissions.includes('episodes:read')) {
      (await nextMatch(harness.fixture, http, isGet('/api/care-episodes'))).flush(page([episode(4, 10, closed ? 'CLOSED' : 'ACTIVE')]));
    }
    return { harness, http, el };
  }

  it('muestra pestañas solo de las secciones permitidas', async () => {
    const { harness, http, el } = await open(['vitals:read', 'notes:read']);
    (await nextMatch(harness.fixture, http, isGet('/api/vital-sign-records'))).flush(page([fakeVital(1), fakeVital(2)]));
    await settle(harness.fixture);
    const tabs = el.querySelector('[data-testid="episode-tabs"]')?.textContent ?? '';
    expect(tabs).toContain('Vitales');
    expect(tabs).toContain('Notas');
    expect(tabs).not.toContain('Actividades');
    expect(el.querySelector('cc-vitals-section')).not.toBeNull();
    expect(el.querySelector('cc-task-panel')).toBeNull();
    expect(el.querySelector('h1')?.textContent).toContain('Episodio #4');
  });

  it('un episodio cerrado desactiva los formularios de escritura', async () => {
    const { harness, http, el } = await open(
      ['episodes:read', 'vitals:read', 'vitals:write', 'notes:read', 'notes:write', 'tasks:read', 'tasks:write'],
      true,
    );
    (await nextMatch(harness.fixture, http, isGet('/api/vital-sign-records'))).flush(page([]));
    await settle(harness.fixture);
    expect(el.querySelector('form')).toBeNull();
    expect(el.textContent).toContain('Cerrado');
  });

  it('sin ai:read no hay pestaña de resumen de IA', async () => {
    const { harness, http, el } = await open(['notes:read']);
    (await nextMatch(harness.fixture, http, isGet('/api/clinical-notes'))).flush(page([fakeNote(1)]));
    await settle(harness.fixture);
    expect(el.querySelector('[data-testid="episode-tabs"]')?.textContent).not.toContain('Resumen IA');
    expect(el.querySelector('cc-ai-draft')).toBeNull();
  });

  it('con ai:read y la IA caída el resto del seguimiento sigue operando', async () => {
    const { harness, http, el } = await open(['notes:read', 'ai:read']);
    (await nextMatch(harness.fixture, http, isGet('/api/clinical-notes'))).flush(page([fakeNote(1)]));
    await settle(harness.fixture);
    (Array.from(el.querySelectorAll('[data-testid="episode-tabs"] button')).find((b) =>
      b.textContent?.includes('Resumen IA'),
    ) as HTMLButtonElement).click();
    harness.fixture.detectChanges();
    (Array.from(el.querySelectorAll('cc-ai-draft button')).find((b) => b.textContent?.includes('Generar')) as HTMLButtonElement).click();
    (await nextMatch(harness.fixture, http, (r) => r.method === 'POST' && r.url === '/api/ai/episodes/4/summary')).flush({
      status: 'UNAVAILABLE',
      episodeId: 4,
    });
    await settle(harness.fixture);
    expect(el.querySelector('[data-testid="ai-unavailable"]')).not.toBeNull();
    (Array.from(el.querySelectorAll('[data-testid="episode-tabs"] button')).find((b) =>
      b.textContent?.includes('Notas'),
    ) as HTMLButtonElement).click();
    (await nextMatch(harness.fixture, http, isGet('/api/clinical-notes'))).flush(page([fakeNote(1)]));
    await settle(harness.fixture);
    expect(el.querySelector('cc-notes-section')?.textContent).toContain('Nota ficticia 1');
  });

  it('id inválido muestra un estado vacío y no pide datos', async () => {
    loginWith(['vitals:read']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/care/episodes/abc', EpisodeCare);
    harness.detectChanges();
    TestBed.inject(HttpTestingController).expectNone(() => true);
    expect((harness.routeNativeElement as HTMLElement).textContent).toContain('El episodio no es válido');
  });
});
